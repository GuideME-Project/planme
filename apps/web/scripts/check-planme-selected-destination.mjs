import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { registerHooks } from "node:module";
import { extname } from "node:path";

// Resolve local TypeScript source without adding a test runner dependency.
registerHooks({ resolve(specifier, context, nextResolve) {
  return nextResolve(specifier.startsWith(".") && !extname(specifier) ? `${specifier}.ts` : specifier, context);
} });
const { autocompletePlanmePlaces, resolveSelectedPlanmePlace } = await import("../lib/planme-places.ts");
const { resolveSelectedDomesticDestination } = await import("../lib/planme-selected-destination.ts");

// Actual Google and TourAPI calls, without request interception or provider doubles.
async function main() {
  if (!process.argv.includes("--confirm-external-api")) throw new Error("실제 API 검증에는 --confirm-external-api가 필요합니다.");
  // GUI-516: TourAPI에서 장소를 못 찾으면 Google 좌표가 있는 시·군으로 일정을 만듭니다.
  // 경복궁·서울역은 예전에 null(필드 오류)이었고, 이제 시·군 일정으로 바뀌는 것이 의도된 변경입니다.
  const regionFallbacks = {
    경복궁: ["서울특별시 종로구"],
    서울역: ["서울특별시 중구", "서울특별시 용산구"],
    울릉도: ["경상북도 울릉군"],
    성산일출봉: ["제주특별자치도 서귀포시"],
    "고성 통일전망대": ["강원특별자치도 고성군"],
    강화도: ["인천광역시 강화군"],
    거제도: ["경상남도 거제시"],
    세종호수공원: ["세종특별자치시"],
  };
  for (const query of ["에버랜드", ...Object.keys(regionFallbacks)]) {
    const token = randomUUID();
    const { suggestions } = await autocompletePlanmePlaces(query, token);
    assert.ok(suggestions.length);
    const selected = await resolveSelectedPlanmePlace(suggestions[0].placeId, token);
    assert.ok(selected);
    assert.equal(selected.countryCode, "KR");
    assert.equal(selected.isAdministrativeArea, false);
    const result = await resolveSelectedDomesticDestination(selected);
    if (query === "에버랜드") {
      assert.ok(result?.placeTitle, `${query}: 실제 TourAPI place 연결 실패`);
      assert.equal(result.searchText, selected.name);
      console.log(JSON.stringify({ query, searchText: result.searchText, tourPlace: result.placeTitle, distanceMeters: result.distanceMeters }));
    } else {
      assert.ok(regionFallbacks[query].includes(result?.searchText), `${query}: 시·군 ${result?.searchText}`);
      console.log(JSON.stringify({ query, selected: selected.name, searchText: result.searchText }));
    }
  }
}
void main();
