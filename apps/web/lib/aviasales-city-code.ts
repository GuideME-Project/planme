// Travelpayouts(Aviasales) 자동완성 API: https://support.travelpayouts.com/hc/en-us/articles/360002322572
const AUTOCOMPLETE_URL = "https://autocomplete.travelpayouts.com/places2";
// 항공 링크용 보조 조회라서 실패·지연 시 지금 Aviasales 링크로 열고 해외 안내 화면을 막지 않습니다.
const LOOKUP_TIMEOUT_MS = 2_000;

type AutocompletePlace = { type?: string; code?: string; name?: string; country_code?: string };

// 자동완성은 비슷한 이름도 돌려줍니다(2026-12-01 실측: 인천광역시 → 부산광역시, Incheon → Jinju). 행정구역 접미사만 떼고 이름이 같은 도시만 씁니다.
const ADMIN_SUFFIX = /(특별자치시|특별자치도|특별시|광역시|시|도)$/;
const comparableName = (name: string) => name.toLowerCase().replace(/\s+/g, "").replace(ADMIN_SUFFIX, "");

// 출발 나라와 같은 나라에서 이름이 같은 첫 도시 코드만 씁니다. 동명 도시(Hanoi → 러시아 HMA 등)는 나라가 달라 버립니다.
export function pickAviasalesCityCode(payload: unknown, countryCode: string, term: string) {
  if (!Array.isArray(payload)) return null;
  const wanted = comparableName(term);
  const place = (payload as AutocompletePlace[]).find((item) =>
    item?.type === "city" && item.country_code === countryCode && /^[A-Z]{3}$/.test(item.code ?? "") &&
    typeof item.name === "string" && comparableName(item.name) === wanted);
  return place?.code ?? null;
}

export async function lookupAviasalesCityCode(name: string, countryCode: string | null) {
  const term = name.trim();
  if (!term || !countryCode || !/^[A-Z]{2}$/.test(countryCode)) return null;
  const url = new URL(AUTOCOMPLETE_URL);
  // Google Places 이름(도쿄도·제주특별자치도)은 자동완성 결과가 0건이라 접미사를 떼고 찾습니다.
  url.searchParams.set("term", term.replace(ADMIN_SUFFIX, "") || term);
  url.searchParams.set("locale", /[가-힣]/.test(term) ? "ko" : "en");
  url.searchParams.append("types[]", "city");
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS), cache: "no-store" });
    if (!response.ok) return null;
    return pickAviasalesCityCode(await response.json(), countryCode, term);
  } catch {
    return null;
  }
}
