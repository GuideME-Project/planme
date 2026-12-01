import assert from "node:assert/strict";
import { partnerLinks, yesimCountryLink } from "../components/home/home-content";
import { yesimCountrySlugs } from "../components/home/yesim-country-slugs";

const target = (destinationCountryCode: string, locale: "ko" | "en" = "ko") => {
  const link = new URL(yesimCountryLink(destinationCountryCode, locale));
  assert.equal(link.origin + link.pathname, "https://tp.media/r");
  assert.equal(link.searchParams.get("campaign_id"), "224");
  assert.equal(link.searchParams.get("marker"), "766533");
  assert.equal(link.searchParams.get("p"), "5998");
  assert.equal(link.searchParams.get("trs"), "576970");
  return link.searchParams.get("u");
};

// 도착 나라 페이지(해외→국내의 KR은 resolvePlanmeGlobalTrip이 도착 domestic일 때만 줍니다: check-partner-destination-country.ts)
assert.equal(target("VN"), "https://yesim.app/ko/country/vietnam/");
assert.equal(target("US", "en"), "https://yesim.app/country/united-states/");
assert.equal(target("gb"), "https://yesim.app/ko/country/united-kingdom/");
assert.equal(target("XK", "en"), "https://yesim.app/country/kosovo/");
assert.equal(target("KR"), "https://yesim.app/ko/country/south-korea/");
assert.equal(target("KR", "en"), "https://yesim.app/country/south-korea/");

// 도착 나라를 모르거나(null·예전 언어 전환 draft의 undefined) Yesim 나라 페이지가 없으면 지금 링크를 그대로 씁니다.
for (const code of ["AQ", "KP", "", "ZZ", null, undefined]) {
  assert.equal(yesimCountryLink(code, "ko"), partnerLinks.esim, String(code));
}
assert.equal(Object.keys(yesimCountrySlugs).length, 196);
assert.ok(Object.keys(yesimCountrySlugs).every((code) => /^[A-Z]{2}$/.test(code)));
console.log("Yesim 도착 나라 제휴 링크 검사 통과");
