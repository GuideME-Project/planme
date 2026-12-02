import assert from "node:assert/strict";
import { aviasalesRouteLink, partnerLinks, yesimCountryLink } from "../components/home/home-content";
import { resolvePlanmeGlobalTrip } from "../lib/planme-global-trip";

// 해외 출발 + 도착 나라 판정 실패(unresolved·unavailable)면 internationalSide는 "origin"이지만 도착이 한국이라는 뜻이 아닙니다.
// 이때 eSIM·항공은 한국이 아니라 지금 링크로 열어야 합니다. Google Geocoding·Travelpayouts 응답만 흉내 냅니다.
const country = (code: string, name: string) => ({
  status: "OK",
  results: [{ geometry: { location: { lat: 1, lng: 1 } }, address_components: [{ short_name: code, long_name: name, types: ["country", "political"] }] }],
});
type Geocode = Record<string, unknown> | "timeout";
async function trip(origin: string, destination: string, geocode: Record<string, Geocode>) {
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (input: URL, init?: RequestInit) => {
    const url = new URL(String(input));
    if (url.hostname === "autocomplete.travelpayouts.com") {
      return Response.json([{ type: "city", code: "TYO", name: "도쿄", country_code: "JP" }, { type: "city", code: "SEL", name: "서울특별시", country_code: "KR" }]);
    }
    const answer = geocode[url.searchParams.get("address") ?? ""];
    if (answer === "timeout") {
      return new Promise((_resolve, reject) => init?.signal?.addEventListener("abort", () => reject(init.signal?.reason)));
    }
    return Response.json(answer ?? { status: "ZERO_RESULTS", results: [] });
  }) as typeof fetch;
  try {
    return await resolvePlanmeGlobalTrip({ origin, destination, selectedOrigin: null, selectedDestination: null });
  } finally {
    globalThis.fetch = realFetch;
  }
}

async function main() {
  process.env.PLANME_GOOGLE_MAPS_API_KEY = "check-only";
  const tokyo = country("JP", "일본");

  // 해외→국내: 도착이 확실히 국내(domestic)일 때만 KR
  const domestic = await trip("도쿄", "서울", { 도쿄: tokyo, 서울: country("KR", "대한민국") });
  assert.equal(domestic?.internationalSide, "origin");
  assert.equal(domestic?.destinationCountryCode, "KR");
  assert.equal(new URL(yesimCountryLink(domestic?.destinationCountryCode, "ko")).searchParams.get("u"), "https://yesim.app/ko/country/south-korea/");
  assert.equal(new URL(aviasalesRouteLink(domestic!)).searchParams.get("u"), "https://www.aviasales.com/?params=TYOKR1");

  // 해외 출발 + 도착 판정 실패: 0건(unresolved), 나라가 섞인 결과(unresolved), 시간 초과(unavailable)
  const mixed = { status: "OK", results: [...country("JP", "일본").results, ...country("KR", "대한민국").results] };
  for (const [label, answer] of [["0건", undefined], ["나라 섞임", mixed], ["시간 초과", "timeout"]] as const) {
    const unknown = await trip("도쿄", "애매한곳", answer === undefined ? { 도쿄: tokyo } : { 도쿄: tokyo, 애매한곳: answer });
    assert.equal(unknown?.internationalSide, "origin", label);
    assert.equal(unknown?.countryCode, "JP", label);
    assert.equal(unknown?.destinationCountryCode, null, label);
    assert.equal(unknown?.originCityCode, "TYO", label);
    assert.equal(yesimCountryLink(unknown?.destinationCountryCode, "ko"), partnerLinks.esim, label);
    assert.equal(aviasalesRouteLink(unknown!), partnerLinks.flight, label);
  }

  // 국내→해외·해외→해외: 도착 나라
  const outbound = await trip("서울", "도쿄", { 서울: country("KR", "대한민국"), 도쿄: tokyo });
  assert.equal(outbound?.internationalSide, "destination");
  assert.equal(outbound?.destinationCountryCode, "JP");
  assert.equal(new URL(aviasalesRouteLink(outbound!)).searchParams.get("u"), "https://www.aviasales.com/?params=SELJP1");
  const abroad = await trip("도쿄", "파리", { 도쿄: tokyo, 파리: country("FR", "프랑스") });
  assert.equal(abroad?.destinationCountryCode, "FR");
  assert.equal(new URL(yesimCountryLink(abroad?.destinationCountryCode, "en")).searchParams.get("u"), "https://yesim.app/country/france/");
}

// AbortSignal.timeout 타이머는 프로세스를 붙잡지 않아, 시간 초과 검사가 끝날 때까지 붙잡아 둡니다.
const keepAlive = setInterval(() => {}, 1_000);
main().then(() => console.log("해외 안내 도착 나라 판정 실패 검사 통과"), (error) => { console.error(error); process.exitCode = 1; })
  .finally(() => clearInterval(keepAlive));
