import { calculateStraightDistanceMeters } from "@planme/core";
import { createTourApiClient } from "./planme-v3/tour-api-client";
import type { resolveSelectedPlanmePlace } from "./planme-places";

// Conservative demo tolerance, not a provider identity guarantee. The real Everland
// provider centroids differ by 1,208m; require a unique title match AND at most 2km.
const SELECTED_PLACE_MAX_DISTANCE_METERS = 2_000;

export async function resolveSelectedDomesticDestination(selected: NonNullable<Awaited<ReturnType<typeof resolveSelectedPlanmePlace>>>) {
  if (selected.countryCode !== "KR") return null;
  if (selected.isAdministrativeArea) return { searchText: selected.searchText };
  try {
    const client = createTourApiClient();
    // One budget for the place lookup and the region fallback.
    const signal = AbortSignal.timeout(5_000);
    // The existing resolver requires one exact/alias title match and a supported region.
    // Sending the address here would take its region-first branch and lose the POI.
    const resolution = await client.resolveDestination(selected.name, signal);
    const place = resolution?.place;
    const lat = Number(place?.mapy);
    const lng = Number(place?.mapx);
    if (place && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      const distanceMeters = calculateStraightDistanceMeters(selected.coordinate, { lat, lng });
      if (distanceMeters <= SELECTED_PLACE_MAX_DISTANCE_METERS) return { searchText: selected.name, placeTitle: place.title, distanceMeters };
    }
    // 장소를 찾지 못하면 Google 좌표가 있는 시·군으로 일정을 만듭니다(울릉도·성산 일출봉 등).
    const region = await client.resolveRegionByCoordinate(selected.coordinate, { signal });
    // 세종은 시·도와 시·군·구 이름이 같아 한 번만 씁니다.
    return region ? { searchText: [...new Set([region.regionName, region.districtName])].join(" "), region } : null;
  } catch {
    return null;
  }
}
