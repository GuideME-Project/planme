import assert from "node:assert/strict";
import { aviasalesRouteLink, partnerLinks, tiqetsSearchLink, yesimCountryLink } from "../components/home/home-content";
import { classifyPlanmeDestinationCountry, isInsideKoreaBounds, pickPlanmeDomesticPlaceCoordinate } from "../lib/planme-destination-country";
import { resolvePlanmeGlobalTrip } from "../lib/planme-global-trip";
import type { resolveSelectedPlanmePlace } from "../lib/planme-places";

// GUI-513: Google이 나라 항목 없이 locality만 주는 해외 지역(코소보 프리슈티나)을 좌표로 해외 판정합니다.
// Google Geocoding·Travelpayouts 응답만 흉내 냅니다. 실제 응답 확인은 check-planme-global-country.mjs·브라우저 테스트가 맡습니다.
type Coordinate = { lat: number; lng: number };
const noCountry = (location: Coordinate) => ({
  status: "OK",
  results: [{ geometry: { location }, address_components: [{ short_name: "X", long_name: "X", types: ["locality", "political"] }] }],
});
const country = (code: string, name: string, location: Coordinate = { lat: 1, lng: 1 }) => ({
  status: "OK",
  results: [{ geometry: { location }, address_components: [{ short_name: code, long_name: name, types: ["country", "political"] }] }],
});
const PRISTINA = { lat: 42.6673053, lng: 21.1643067 };

// 1) 한국 좌표 범위: 섬·접경 포함 국내는 안, 대마도·개성은 넉넉한 사각형 안(나라 항목이 오므로 실제로는 영향 없음)
const inside: Array<[string, Coordinate]> = [
  ["서울", { lat: 37.5665, lng: 126.978 }], ["부산", { lat: 35.1796, lng: 129.0756 }],
  ["제주 성산", { lat: 33.4581, lng: 126.9426 }], ["마라도", { lat: 33.1128, lng: 126.2669 }],
  ["울릉도", { lat: 37.4844, lng: 130.9057 }], ["독도 동도", { lat: 37.2413, lng: 131.8695 }],
  ["백령도", { lat: 37.9661, lng: 124.6166 }], ["고성 통일전망대", { lat: 38.5866, lng: 128.3714 }],
  ["철원", { lat: 38.1467, lng: 127.3133 }], ["대마도(사각형 안)", { lat: 34.2, lng: 129.29 }],
  ["개성(사각형 안)", { lat: 37.9708, lng: 126.5544 }],
];
const outside: Array<[string, Coordinate]> = [
  ["프리슈티나", PRISTINA], ["독도 동쪽 바다", { lat: 37.24, lng: 132.1 }], ["마라도 남쪽 바다", { lat: 32.9, lng: 126.27 }],
  ["상하이", { lat: 31.2304, lng: 121.4737 }], ["평양", { lat: 39.0392, lng: 125.7625 }], ["오키 제도", { lat: 36.2, lng: 133.3 }],
];
for (const [label, { lat, lng }] of inside) assert.equal(isInsideKoreaBounds(lat, lng), true, label);
for (const [label, { lat, lng }] of outside) assert.equal(isInsideKoreaBounds(lat, lng), false, label);

// 2) 직접 입력 판정: 나라 항목이 없을 때만 좌표를 봅니다
for (const [label, coordinate] of inside) {
  assert.deepEqual(classifyPlanmeDestinationCountry(label, noCountry(coordinate)), { status: "unresolved" }, label);
}
for (const [label, coordinate] of outside) {
  assert.deepEqual(classifyPlanmeDestinationCountry(label, noCountry(coordinate)), { status: "international", countryCode: null, countryName: null }, label);
}
// 나라 항목이 있으면 좌표와 상관없이 기존 판정
assert.deepEqual(classifyPlanmeDestinationCountry("서울", country("KR", "대한민국", PRISTINA)), { status: "domestic", destination: "서울" });
assert.deepEqual(classifyPlanmeDestinationCountry("대마도", country("JP", "일본", { lat: 34.2, lng: 129.29 })), { status: "international", countryCode: "JP", countryName: "일본" });
// 나라 없는 해외 + 나라 있는 해외가 섞이면 지금처럼 unresolved, 나라 없는 해외끼리는 해외
const mixed = { status: "OK", results: [...noCountry(PRISTINA).results, ...country("RS", "세르비아").results] };
assert.deepEqual(classifyPlanmeDestinationCountry("섞임", mixed), { status: "unresolved" });
const twoUnknown = { status: "OK", results: [...noCountry(PRISTINA).results, ...noCountry({ lat: 42.6, lng: 21.2 }).results] };
assert.equal(classifyPlanmeDestinationCountry("둘", twoUnknown).status, "international");

// GUI-516: 직접 입력 관광지·지명의 Google 좌표는 한국 안 장소 1건일 때만 씁니다(체인 상호는 Google이 결과를 주지 않음).
const GOSEONG = { lat: 38.5867, lng: 128.3748 };
const place = (types: string[], location: Coordinate = GOSEONG, code = "KR", extra: object = {}) => ({
  types, geometry: { location }, address_components: [{ short_name: code, long_name: code, types: ["country", "political"] }], ...extra,
});
assert.deepEqual(pickPlanmeDomesticPlaceCoordinate("고성 통일전망대", { status: "OK", results: [place(["establishment", "point_of_interest"])] }), GOSEONG);
assert.deepEqual(pickPlanmeDomesticPlaceCoordinate("남산타워", { status: "OK", results: [place(["tourist_attraction"])] }), GOSEONG);
assert.deepEqual(pickPlanmeDomesticPlaceCoordinate("성산일출봉", { status: "OK", results: [place(["establishment", "natural_feature"])] }), GOSEONG);
assert.equal(pickPlanmeDomesticPlaceCoordinate("스타벅스", { status: "ZERO_RESULTS", results: [] }), null);
assert.equal(pickPlanmeDomesticPlaceCoordinate("둘", { status: "OK", results: [place(["point_of_interest"]), place(["point_of_interest"])] }), null);
assert.equal(pickPlanmeDomesticPlaceCoordinate("부분", { status: "OK", results: [place(["point_of_interest"], GOSEONG, "KR", { partial_match: true })] }), null);
assert.equal(pickPlanmeDomesticPlaceCoordinate("명동", { status: "OK", results: [place(["political", "sublocality"])] }), null);
assert.equal(pickPlanmeDomesticPlaceCoordinate("도쿄타워", { status: "OK", results: [place(["tourist_attraction"], { lat: 35.6586, lng: 139.7454 }, "JP")] }), null);

// 3) 해외 안내 결과: 직접 입력·후보 선택 × 출발·도착 방향
type SelectedPlace = NonNullable<Awaited<ReturnType<typeof resolveSelectedPlanmePlace>>>;
const selected = (name: string, countryCode: string | null, coordinate: Coordinate): SelectedPlace => ({
  countryCode, countryName: countryCode ? name : null, name, formattedAddress: name, searchText: name,
  isAdministrativeArea: true, coordinate, attributions: [],
});
const geocode: Record<string, unknown> = {
  프리슈티나: noCountry(PRISTINA), Pristina: noCountry(PRISTINA),
  서울: country("KR", "대한민국"), 도쿄: country("JP", "일본"),
};
async function trip(origin: string, destination: string, places: { origin?: SelectedPlace; destination?: SelectedPlace } = {}) {
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (input: URL) => {
    const url = new URL(String(input));
    if (url.hostname === "autocomplete.travelpayouts.com") {
      return Response.json([{ type: "city", code: "TYO", name: "도쿄", country_code: "JP" }, { type: "city", code: "SEL", name: "서울", country_code: "KR" }]);
    }
    return Response.json(geocode[url.searchParams.get("address") ?? ""] ?? { status: "ZERO_RESULTS", results: [] });
  }) as typeof fetch;
  try {
    return await resolvePlanmeGlobalTrip({ origin, destination, selectedOrigin: places.origin ?? null, selectedDestination: places.destination ?? null });
  } finally {
    globalThis.fetch = realFetch;
  }
}

async function main() {
  process.env.PLANME_GOOGLE_MAPS_API_KEY = "check-only";
  const pristina = selected("프리슈티나", null, PRISTINA);
  const seoul = selected("서울", "KR", { lat: 37.5665, lng: 126.978 });
  const tokyo = selected("도쿄", "JP", { lat: 35.68, lng: 139.76 });
  const cases = [
    { label: "서울→프리슈티나 입력", origin: "서울", destination: "프리슈티나", side: "destination", code: null, destinationCode: null, originCity: "SEL" },
    { label: "서울→Pristina 입력", origin: "서울", destination: "Pristina", side: "destination", code: null, destinationCode: null, originCity: "SEL" },
    { label: "서울→프리슈티나 선택", origin: "서울", destination: "프리슈티나", places: { origin: seoul, destination: pristina }, side: "destination", code: null, destinationCode: null, originCity: "SEL" },
    { label: "프리슈티나→서울 입력", origin: "프리슈티나", destination: "서울", side: "origin", code: null, destinationCode: "KR", originCity: null },
    { label: "프리슈티나→서울 선택", origin: "프리슈티나", destination: "서울", places: { origin: pristina, destination: seoul }, side: "origin", code: null, destinationCode: "KR", originCity: null },
    { label: "프리슈티나→Pristina 입력", origin: "프리슈티나", destination: "Pristina", side: "destination", code: null, destinationCode: null, originCity: null },
    { label: "프리슈티나→프리슈티나 선택", origin: "프리슈티나", destination: "프리슈티나", places: { origin: pristina, destination: pristina }, side: "destination", code: null, destinationCode: null, originCity: null },
    { label: "프리슈티나→도쿄 선택", origin: "프리슈티나", destination: "도쿄", places: { origin: pristina, destination: tokyo }, side: "destination", code: "JP", destinationCode: "JP", originCity: null },
    { label: "도쿄→프리슈티나 입력", origin: "도쿄", destination: "프리슈티나", side: "destination", code: null, destinationCode: null, originCity: "TYO" },
  ] as const;
  for (const testCase of cases) {
    const result = await trip(testCase.origin, testCase.destination, "places" in testCase ? testCase.places : {});
    assert.ok(result, testCase.label);
    assert.equal(result.internationalSide, testCase.side, testCase.label);
    assert.equal(result.countryCode, testCase.code, testCase.label);
    assert.equal(result.destinationCountryCode, testCase.destinationCode, testCase.label);
    assert.equal(result.originCityCode, testCase.originCity, testCase.label);
    // 나라를 모르면 eSIM·항공은 지금 링크, Tiqets는 목적지 이름 검색
    if (testCase.destinationCode === null) assert.equal(yesimCountryLink(result.destinationCountryCode, "ko"), partnerLinks.esim, testCase.label);
    if (testCase.originCity === null || testCase.destinationCode === null) assert.equal(aviasalesRouteLink(result), partnerLinks.flight, testCase.label);
    assert.match(new URL(tiqetsSearchLink(result.destination, "ko")).searchParams.get("u") ?? "", /\/search\?q=/, testCase.label);
  }
  // 프리슈티나→서울은 GUI-507 규칙대로 도착 나라(한국) eSIM 페이지
  const inbound = await trip("프리슈티나", "서울");
  assert.equal(new URL(yesimCountryLink(inbound?.destinationCountryCode, "ko")).searchParams.get("u"), "https://yesim.app/ko/country/south-korea/");
  // 국내→국내는 해외 안내가 아님
  assert.equal(await trip("서울", "서울", { origin: seoul, destination: seoul }), null);
}

main().then(() => console.log("나라 없는 해외 지역 판정 검사 통과"), (error) => { console.error(error); process.exitCode = 1; });
