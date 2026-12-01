import assert from "node:assert/strict";
import { tiqetsSearchLink } from "../components/home/home-content";

const link = new URL(tiqetsSearchLink(" 후에 ", "ko"));
assert.equal(link.origin + link.pathname, "https://tp.media/r");
assert.equal(link.searchParams.get("marker"), "766533");
assert.equal(link.searchParams.get("trs"), "576970");
assert.equal(link.searchParams.get("campaign_id"), "89");
assert.equal(link.searchParams.get("p"), "2074");
assert.equal(link.searchParams.get("u"), "https://www.tiqets.com/ko/search?q=%ED%9B%84%EC%97%90");
assert.equal(new URL(tiqetsSearchLink("Ho Chi Minh & Co", "en")).searchParams.get("u"), "https://www.tiqets.com/en/search?q=Ho+Chi+Minh+%26+Co");
assert.equal(new URL(tiqetsSearchLink("후에", "en")).searchParams.get("u"), "https://www.tiqets.com/ko/search?q=%ED%9B%84%EC%97%90");
console.log("Tiqets 목적지 제휴 링크 검사 통과");
