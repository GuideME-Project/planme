import assert from "node:assert/strict";
import { aviasalesRouteLink, partnerLinks } from "../components/home/home-content";
import { lookupAviasalesCityCode, pickAviasalesCityCode } from "../lib/aviasales-city-code";

const params = (trip: Parameters<typeof aviasalesRouteLink>[0]) => {
  const link = new URL(aviasalesRouteLink(trip));
  assert.equal(link.origin + link.pathname, "https://tp.media/r");
  assert.equal(link.searchParams.get("campaign_id"), "100");
  assert.equal(link.searchParams.get("marker"), "766533");
  assert.equal(link.searchParams.get("p"), "4114");
  assert.equal(link.searchParams.get("trs"), "576970");
  const target = new URL(link.searchParams.get("u")!);
  assert.equal(target.origin + target.pathname, "https://www.aviasales.com/");
  return target.searchParams.get("params");
};

// 국내→해외: 출발 도시(SEL) → 도착 나라(VN)
assert.equal(params({ originCityCode: "SEL", countryCode: "VN", internationalSide: "destination" }), "SELVN1");
// 해외→국내: countryCode는 출발 나라(JP)지만 도착은 한국(GUI-495 방향 사고 재발 방지)
assert.equal(params({ originCityCode: "TYO", countryCode: "JP", internationalSide: "origin" }), "TYOKR1");
// 해외→해외: 출발 도시(PAR) → 도착 나라(IT), 소문자 나라 코드도 대문자로(params는 대소문자 구분)
assert.equal(params({ originCityCode: "PAR", countryCode: "it", internationalSide: "destination" }), "PARIT1");
// 예전 언어 전환 draft처럼 internationalSide가 없으면 해외 쪽을 목적지로 봅니다.
assert.equal(params({ originCityCode: "SEL", countryCode: "TH" }), "SELTH1");

// 출발 도시 코드가 없거나 형식이 다르면 지금 링크
for (const originCityCode of [null, undefined, "", "sel", "SE", "SEL1"]) {
  assert.equal(aviasalesRouteLink({ originCityCode, countryCode: "VN", internationalSide: "destination" }), partnerLinks.flight, String(originCityCode));
}
assert.equal(aviasalesRouteLink({ originCityCode: "SEL", countryCode: "", internationalSide: "destination" }), partnerLinks.flight);

// 자동완성 응답: 출발 나라와 같은 나라에서 이름이 같은 도시만(행정구역 접미사는 떼고 비교)
const hanoi = [{ type: "city", code: "HAN", name: "Hanoi", country_code: "VN" }, { type: "city", code: "HMA", name: "Hanoi", country_code: "RU" }];
assert.equal(pickAviasalesCityCode(hanoi, "VN", "Hanoi"), "HAN");
assert.equal(pickAviasalesCityCode(hanoi, "RU", "hanoi"), "HMA");
assert.equal(pickAviasalesCityCode(hanoi, "KR", "Hanoi"), null);
// 2026-12-01 실측 응답: 비슷한 이름의 다른 도시는 버립니다.
const metro = [{ type: "city", code: "PUS", name: "부산광역시", country_code: "KR" }, { type: "city", code: "TAE", name: "대구광역시", country_code: "KR" }];
assert.equal(pickAviasalesCityCode(metro, "KR", "인천광역시"), null);
assert.equal(pickAviasalesCityCode(metro, "KR", "부산광역시"), "PUS");
assert.equal(pickAviasalesCityCode(metro, "KR", "부산"), "PUS");
assert.equal(pickAviasalesCityCode([{ type: "city", code: "HIN", name: "Jinju", country_code: "KR" }], "KR", "Incheon"), null);
assert.equal(pickAviasalesCityCode([{ type: "city", code: "SEL", name: "서울특별시", country_code: "KR" }], "KR", "서울"), "SEL");
assert.equal(pickAviasalesCityCode([{ type: "city", code: "CJU", name: "제주시", country_code: "KR" }], "KR", "제주특별자치도"), "CJU");
assert.equal(pickAviasalesCityCode([{ type: "city", code: "NYC", name: "New York", country_code: "US" }], "US", "new york"), "NYC");
assert.equal(pickAviasalesCityCode([{ type: "airport", code: "ICN", name: "인천", country_code: "KR" }], "KR", "인천"), null);
assert.equal(pickAviasalesCityCode([{ type: "city", code: "se", name: "서울", country_code: "KR" }], "KR", "서울"), null);
for (const payload of [null, {}, "SEL", undefined]) assert.equal(pickAviasalesCityCode(payload, "KR", "서울"), null);

// 자동완성 실패·시간 초과·오류 응답이면 null(화면은 지금 링크)
async function checkLookup() {
  const realFetch = globalThis.fetch;
  try {
    assert.equal(await lookupAviasalesCityCode("서울", null), null);
    assert.equal(await lookupAviasalesCityCode("  ", "KR"), null);
    let requested = "";
    globalThis.fetch = (async (url: URL) => { requested = String(url); return Response.json([{ type: "city", code: "SEL", name: "서울특별시", country_code: "KR" }]); }) as typeof fetch;
    assert.equal(await lookupAviasalesCityCode(" 서울특별시 ", "KR"), "SEL");
    assert.equal(new URL(requested).searchParams.get("term"), "서울");
    assert.equal(new URL(requested).searchParams.get("locale"), "ko");
    assert.equal(new URL(requested).searchParams.get("types[]"), "city");
    assert.equal(await lookupAviasalesCityCode("도쿄도", "KR"), null, "나라가 다르면 버림");
    assert.equal(new URL(requested).searchParams.get("term"), "도쿄");
    await lookupAviasalesCityCode("Paris", "FR");
    assert.equal(new URL(requested).searchParams.get("locale"), "en");
    globalThis.fetch = (async () => { throw new TypeError("fetch failed"); }) as typeof fetch;
    assert.equal(await lookupAviasalesCityCode("서울", "KR"), null);
    globalThis.fetch = (async () => new Response("bad gateway", { status: 502 })) as typeof fetch;
    assert.equal(await lookupAviasalesCityCode("서울", "KR"), null);
    globalThis.fetch = (async () => new Response("not json")) as typeof fetch;
    assert.equal(await lookupAviasalesCityCode("서울", "KR"), null);
    globalThis.fetch = ((_url: URL, init?: RequestInit) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
    })) as typeof fetch;
    const started = Date.now();
    assert.equal(await lookupAviasalesCityCode("서울", "KR"), null);
    assert.ok(Date.now() - started < 3_000, "시간 초과는 2초 안팎에서 끝나야 합니다");
  } finally {
    globalThis.fetch = realFetch;
  }
}
// AbortSignal.timeout 타이머는 프로세스를 붙잡지 않아, 시간 초과 검사가 끝날 때까지 붙잡아 둡니다.
const keepAlive = setInterval(() => {}, 1_000);
checkLookup().then(() => console.log("Aviasales 노선 제휴 링크 검사 통과"), (error) => { console.error(error); process.exitCode = 1; })
  .finally(() => clearInterval(keepAlive));
