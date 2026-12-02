// Google Geocoding response contract: https://developers.google.com/maps/documentation/geocoding/requests-geocoding
const GOOGLE_GEOCODING_URL = "https://maps.googleapis.com/maps/api/geocode/json";
// Country lookup is a bounded preflight; provider failure must not block domestic generation.
const COUNTRY_LOOKUP_TIMEOUT_MS = 2_500;

type GeocodingComponent = {
  long_name?: string;
  short_name?: string;
  types?: string[];
};

export type DestinationGeocodingResponse = {
  status?: string;
  results?: Array<{
    partial_match?: boolean;
    types?: string[];
    address_components?: GeocodingComponent[];
    geometry?: { location?: { lat?: number; lng?: number } };
  }>;
};

// 한국 극점(국토지리정보원, 1/50,000 지형도 ±5″): 동단 독도 동도 131°52′22″E, 남단 마라도 33°06′43″N.
// https://www.molit.go.kr/kids/USR/WPGE0201/m_36059/DTL.jsp
// 남한 서단 백령도(약 124°36′E)와 북단 고성(약 38°37′N)은 공식 극점이 아니어서 근삿값입니다. 사방 약 0.1° 여유를 둡니다.
// 넉넉한 사각형이라 대마도·규슈 북부·옹진·개성도 안에 들어갑니다. 그런 곳은 Google이 보통 나라 항목을 주므로 이 판정까지 오지 않습니다.
const KOREA_BOUNDS = { south: 33.0, north: 38.75, west: 124.5, east: 132.0 };

/** 나라 항목이 없는 Google 결과를 해외로 볼지 정할 때만 씁니다. 사각형 안이면 해외로 보지 않습니다. */
export function isInsideKoreaBounds(lat: number, lng: number) {
  return lat >= KOREA_BOUNDS.south && lat <= KOREA_BOUNDS.north && lng >= KOREA_BOUNDS.west && lng <= KOREA_BOUNDS.east;
}

export type PlanmeDestinationCountry =
  // countryCode·countryName null: 나라 항목은 없지만 좌표가 한국 밖인 해외(코소보 프리슈티나 등)
  | { status: "international"; countryCode: string | null; countryName: string | null }
  | { status: "domestic"; destination: string }
  | { status: "unresolved" }
  | { status: "unavailable" };

export async function resolvePlanmeDestinationCountry(destination: string): Promise<PlanmeDestinationCountry> {
  const payload = await requestDestinationGeocoding(destination);
  return payload ? classifyPlanmeDestinationCountry(destination, payload) : { status: "unavailable" };
}

// Geocoding 결과 types 중 장소를 뜻하는 값입니다. https://developers.google.com/maps/documentation/geocoding/requests-geocoding#Types
const PLACE_RESULT_TYPES = ["point_of_interest", "tourist_attraction", "natural_feature"];

/**
 * 직접 입력한 국내 관광지·지명(고성 통일전망대, 남산타워 등)의 Google 좌표입니다.
 * 결과가 한국 안의 장소 1건일 때만 돌려줍니다. 체인 상호(스타벅스·이마트 등)는 Google이 결과를 주지 않아 null입니다.
 */
export async function lookupPlanmeDomesticPlaceCoordinate(destination: string, signal?: AbortSignal) {
  const payload = await requestDestinationGeocoding(destination, signal);
  return payload ? pickPlanmeDomesticPlaceCoordinate(destination, payload) : null;
}

export function pickPlanmeDomesticPlaceCoordinate(destination: string, payload: DestinationGeocodingResponse) {
  const result = payload?.status === "OK" && Array.isArray(payload.results) && payload.results.length === 1
    ? payload.results[0]
    : null;
  if (!result || classifyGeocodingResult(destination, result).status !== "domestic") return null;
  if (!Array.isArray(result.types) || !result.types.some((type) => PLACE_RESULT_TYPES.includes(type))) return null;
  const location = result.geometry?.location;
  return location && typeof location.lat === "number" && typeof location.lng === "number"
    ? { lat: location.lat, lng: location.lng }
    : null;
}

async function requestDestinationGeocoding(destination: string, signal?: AbortSignal) {
  const key = process.env.PLANME_GOOGLE_MAPS_API_KEY?.trim();
  if (!key) return null;

  const url = new URL(GOOGLE_GEOCODING_URL);
  url.searchParams.set("address", destination);
  url.searchParams.set("language", "ko");
  url.searchParams.set("region", "kr");
  url.searchParams.set("key", key);
  try {
    const timeout = AbortSignal.timeout(COUNTRY_LOOKUP_TIMEOUT_MS);
    const response = await fetch(url, {
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      cache: "no-store",
    });
    if (!response.ok) return null;
    return JSON.parse(await response.text()) as DestinationGeocodingResponse;
  } catch {
    // Do not log the request URL: it contains the server API key.
    return null;
  }
}

export function classifyPlanmeDestinationCountry(
  destination: string,
  payload: DestinationGeocodingResponse,
): PlanmeDestinationCountry {
  if (payload?.status === "ZERO_RESULTS") return { status: "unresolved" };
  if (payload?.status !== "OK") return { status: "unavailable" };
  if (!Array.isArray(payload.results) || payload.results.length === 0) {
    return { status: "unresolved" };
  }
  const matches = payload.results.map((result) => classifyGeocodingResult(destination, result));
  // City and province results can both resolve to KR; retain the user's entire domestic query.
  if (matches.every((match) => match.status === "domestic")) {
    return { status: "domestic", destination };
  }
  const first = matches[0];
  // This preflight confirms the country, not one exact city or coordinate.
  if (first.status === "international" && matches.every((match) =>
    match.status === "international" && match.countryCode === first.countryCode,
  )) {
    return first;
  }
  return { status: "unresolved" };
}

function classifyGeocodingResult(
  destination: string,
  result: NonNullable<DestinationGeocodingResponse["results"]>[number],
): PlanmeDestinationCountry {
  if (!result || result.partial_match || !Array.isArray(result.address_components)) {
    return { status: "unresolved" };
  }
  const coordinate = result.geometry?.location;
  if (
    typeof coordinate?.lat !== "number" || !Number.isFinite(coordinate.lat) || Math.abs(coordinate.lat) > 90 ||
    typeof coordinate.lng !== "number" || !Number.isFinite(coordinate.lng) || Math.abs(coordinate.lng) > 180
  ) {
    return { status: "unresolved" };
  }
  const countries = result.address_components.filter((component) =>
    Array.isArray(component?.types) && component.types.includes("country"),
  );
  if (countries.length === 0) {
    return isInsideKoreaBounds(coordinate.lat, coordinate.lng)
      ? { status: "unresolved" }
      : { status: "international", countryCode: null, countryName: null };
  }
  const country = countries[0];
  if (
    countries.length !== 1 || typeof country?.short_name !== "string" ||
    !/^[A-Z]{2}$/.test(country.short_name) || typeof country.long_name !== "string" || !country.long_name.trim()
  ) {
    return { status: "unresolved" };
  }
  if (country.short_name !== "KR") {
    return { status: "international", countryCode: country.short_name, countryName: country.long_name.trim() };
  }

  return { status: "domestic", destination };
}
