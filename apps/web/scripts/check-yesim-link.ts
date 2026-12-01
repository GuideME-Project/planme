import assert from "node:assert/strict";
import { partnerLinks, yesimCountryLink } from "../components/home/home-content";
import { yesimCountrySlugs } from "../components/home/yesim-country-slugs";

const target = (countryCode: string, internationalSide: "origin" | "destination" | undefined, locale: "ko" | "en" = "ko") => {
  const link = new URL(yesimCountryLink({ countryCode, internationalSide }, locale));
  assert.equal(link.origin + link.pathname, "https://tp.media/r");
  assert.equal(link.searchParams.get("campaign_id"), "224");
  assert.equal(link.searchParams.get("marker"), "766533");
  assert.equal(link.searchParams.get("p"), "5998");
  assert.equal(link.searchParams.get("trs"), "576970");
  return link.searchParams.get("u");
};

// 국내→해외·해외→해외: 도착(해외) 나라 페이지
assert.equal(target("VN", "destination"), "https://yesim.app/ko/country/vietnam/");
assert.equal(target("US", "destination", "en"), "https://yesim.app/country/united-states/");
assert.equal(target("gb", "destination"), "https://yesim.app/ko/country/united-kingdom/");
assert.equal(target("XK", "destination", "en"), "https://yesim.app/country/kosovo/");
// 해외→국내: countryCode는 출발 나라(JP)지만 도착 나라 한국으로 엽니다(GUI-495 방향 사고 재발 방지).
assert.equal(target("JP", "origin"), "https://yesim.app/ko/country/south-korea/");
assert.equal(target("FR", "origin", "en"), "https://yesim.app/country/south-korea/");
// 예전 언어 전환 draft처럼 internationalSide가 없으면 해외 쪽을 목적지로 봅니다.
assert.equal(target("TH", undefined), "https://yesim.app/ko/country/thailand/");

// Yesim 나라 페이지가 없는 나라는 지금 링크를 그대로 씁니다.
for (const code of ["AQ", "KP", "", "ZZ"]) {
  assert.equal(yesimCountryLink({ countryCode: code, internationalSide: "destination" }, "ko"), partnerLinks.esim, code);
}
assert.equal(Object.keys(yesimCountrySlugs).length, 196);
assert.ok(Object.keys(yesimCountrySlugs).every((code) => /^[A-Z]{2}$/.test(code)));
console.log("Yesim 도착 나라 제휴 링크 검사 통과");
