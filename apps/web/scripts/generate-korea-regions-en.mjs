// lib/i18n/korea-regions-en.json(국내 지역명 → 영문)을 만드는 스크립트입니다. 시·군·구가 바뀌면 다시 실행합니다.
// 근거: 한국관광공사 TourAPI의 국문(KorService2)·영문(EngService2) 이름을 같은 코드로 짝지은 값입니다.
// 서비스는 만들어 둔 JSON만 읽고 EngService2를 부르지 않습니다.
// 실행(apps/web): node --env-file=.env.development scripts/generate-korea-regions-en.mjs
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";

async function listItems(service, operation, params = {}) {
  const url = new URL(`https://apis.data.go.kr/B551011/${service}/${operation}`);
  const key = process.env.TOUR_API_SERVICE_KEY ?? "";
  url.search = new URLSearchParams({
    MobileOS: "ETC", MobileApp: "PlanME", _type: "json", numOfRows: "1000", pageNo: "1", ...params,
    serviceKey: key.includes("%") ? decodeURIComponent(key) : key,
  }).toString();
  const response = await fetch(url);
  assert.equal(response.status, 200, `${service}/${operation} HTTP ${response.status}`);
  const items = (await response.json()).response.body.items.item;
  assert.ok(items.length > 0);
  return items;
}

async function pairNames(operation, params, codeOf, namesOf) {
  const [korean, english] = await Promise.all(["KorService2", "EngService2"].map((service) => listItems(service, operation, params)));
  const englishByCode = new Map(english.map((item) => [codeOf(item), namesOf(item)]));
  return korean.flatMap((item) => {
    const translated = englishByCode.get(codeOf(item));
    assert.ok(translated, `영문 이름이 없는 코드: ${codeOf(item)}`);
    return namesOf(item).map((name, index) => [name, translated[index]]);
  });
}

const districts = await pairNames("ldongCode2", { lDongListYn: "Y" },
  (item) => `${item.lDongRegnCd}-${item.lDongSignguCd}`, (item) => [item.lDongRegnNm, item.lDongSignguNm]);
// 법정동 목록에는 통합 전 이름(광주·전라남도)이 없는데 Google 주소는 아직 이 이름을 씁니다.
const areas = await pairNames("areaCode2", {}, (item) => String(item.code), (item) => [item.name]);

const names = {};
for (const [korean, english] of districts) {
  // 같은 이름의 시·군·구(고성군·중구 등)는 영문도 같아야 이름만으로 찾을 수 있습니다.
  assert.equal(names[korean] ?? english, english, `영문 이름이 둘인 지역: ${korean}`);
  names[korean] = english;
}
for (const [korean, english] of areas) names[korean] ??= english;
// 지역 코드 목록은 「광주」로만 적고 Google 주소는 「광주광역시」로 적습니다.
names["광주광역시"] = names["광주"];
// 줄여 쓴 이름(경주·고성·제주도)은 공식 영문을 그대로 쓰거나 시·군 표기만 뗍니다.
for (const [korean, english] of Object.entries(names)) {
  if (korean.endsWith("특별자치도")) names[korean.replace("특별자치도", "도")] ??= english;
  const short = korean.match(/^([가-힣]{2,}?)(특별자치시|특별자치도|광역시|시|군)$/)?.[1];
  if (short) names[short] ??= english.replace(/-(si|gun|do)$/, "");
}
writeFileSync(new URL("../lib/i18n/korea-regions-en.json", import.meta.url), `${JSON.stringify(names, null, 2)}\n`);
console.log(`국내 지역 영문 이름 ${Object.keys(names).length}개를 저장했습니다.`);
