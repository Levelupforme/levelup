export type GeoSample = { lat: number; lng: number; atMs: number };

const EARTH_RADIUS_M = 6_371_000;
const GAP_RESET_MS = 2 * 60_000;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function dwellSatisfied(
  samples: GeoSample[],
  place: { lat: number; lng: number; radiusM: number; dwellMinutes: number },
): boolean {
  const needMs = place.dwellMinutes * 60_000;
  const ordered = samples.slice().sort((a, b) => a.atMs - b.atMs);
  let segStart: number | null = null;
  let prevInside: number | null = null;

  for (const s of ordered) {
    const inside = haversineMeters(s, place) <= place.radiusM;
    if (!inside) {
      if (segStart != null && prevInside != null && prevInside - segStart >= needMs) {
        return true;
      }
      segStart = null;
      prevInside = null;
      continue;
    }
    if (segStart == null || prevInside == null || s.atMs - prevInside > GAP_RESET_MS) {
      if (segStart != null && prevInside != null && prevInside - segStart >= needMs) {
        return true;
      }
      segStart = s.atMs;
    }
    prevInside = s.atMs;
  }
  return segStart != null && prevInside != null && prevInside - segStart >= needMs;
}
