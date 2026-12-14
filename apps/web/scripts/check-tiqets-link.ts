import assert from "node:assert/strict";
import { picks, tiqetsSearchLink } from "../components/home/home-content";

const link = new URL(tiqetsSearchLink(" 후에 ", "ko"));
assert.equal(link.origin + link.pathname, "https://tp.media/r");
assert.equal(link.searchParams.get("marker"), "766533");
assert.equal(link.searchParams.get("trs"), "576970");
assert.equal(link.searchParams.get("campaign_id"), "89");
assert.equal(link.searchParams.get("p"), "2074");
assert.equal(link.searchParams.get("u"), "https://www.tiqets.com/ko/search?q=%ED%9B%84%EC%97%90");
assert.equal(new URL(tiqetsSearchLink("Ho Chi Minh & Co", "en")).searchParams.get("u"), "https://www.tiqets.com/en/search?q=Ho+Chi+Minh+%26+Co");
assert.equal(new URL(tiqetsSearchLink("후에", "en")).searchParams.get("u"), "https://www.tiqets.com/ko/search?q=%ED%9B%84%EC%97%90");

const query = (name: string, locale: "ko" | "en" = "ko") => new URL(new URL(tiqetsSearchLink(name, locale)).searchParams.get("u")!).searchParams.get("q");
// Google Places 이름의 긴 행정구역 접미사는 Tiqets 검색 0건이라 뗍니다(2026-12-01 Tiqets 실측).
for (const [name, expected] of [["서울특별시", "서울"], ["부산광역시", "부산"], ["세종특별자치시", "세종"], ["제주특별자치도", "제주"], [" 강원특별자치도 ", "강원"]]) {
  assert.equal(query(name), expected, name);
}
// 시·도로 끝나는 지명은 그대로 둡니다(도쿄도·제주도도 Tiqets 결과에 목적지가 나옴).
for (const name of ["경기도", "제주도", "도쿄도", "오사카시", "올랜도", "아시시", "트빌리시", "특별시"]) {
  assert.equal(query(name), name, name);
}
assert.equal(query("Bratislava", "en"), "Bratislava");
// 홈 서울 카드는 같은 Planme full link로 Tiqets 서울역 아렉스+N서울타워 상품을 엽니다(GUI-576).
const seoul = picks.find((pick) => pick.id === "seoul")!;
for (const [href, site] of [[seoul.href, "ko"], [seoul.hrefEn!, "en"]] as const) {
  const seoulLink = new URL(href);
  assert.equal(seoulLink.origin + seoulLink.pathname, "https://tp.media/r");
  assert.equal(seoulLink.searchParams.get("campaign_id"), "89");
  assert.equal(seoulLink.searchParams.get("p"), "2074");
  assert.equal(seoulLink.searchParams.get("u"), `https://www.tiqets.com/${site}/seoul-station-arex-train-ticket-n-seoul-tower-entry-ticket-b284783/`);
}
console.log("Tiqets 목적지 제휴 링크 검사 통과");
