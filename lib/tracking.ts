export type Point = { latitude: number; longitude: number };
export type Track = { points: Point[]; lengths: number[]; total: number };
export const speed = 12;
export const staleAfter = 18000;

// Decode each precision-5 road geometry independently. A malformed route
// must never fall back to a straight line between the two addresses.
export function road(
  input: string | string[] | null | undefined,
): Track | null {
  const points: Point[] = [],
    lengths: number[] = [];
  let total = 0;
  for (const line of Array.isArray(input) ? input : [input]) {
    if (typeof line !== "string" || !line.length) return null;
    let i = 0,
      lat = 0,
      lng = 0;
    function delta() {
      let n = 0,
        shift = 0;
      while (i < line!.length && shift <= 30) {
        const b = line!.charCodeAt(i++) - 63;
        if (b < 0 || b > 63) return NaN;
        n += (b & 31) * 2 ** shift;
        if (b < 32) return n % 2 ? -(n + 1) / 2 : n / 2;
        shift += 5;
      }
      return NaN;
    }
    while (i < line.length) {
      lat += delta();
      lng += delta();
      if (
        !Number.isFinite(lat + lng) ||
        Math.abs(lat) > 9000000 ||
        Math.abs(lng) > 18000000
      )
        return null;
      const p = { latitude: lat / 1e5, longitude: lng / 1e5 },
        prev = points.at(-1);
      if (prev) {
        const distance =
          Math.hypot(
            p.latitude - prev.latitude,
            (p.longitude - prev.longitude) *
              Math.cos((p.latitude * Math.PI) / 180),
          ) * 111195;
        if (!distance) continue;
        total += distance;
      }
      points.push(p);
      lengths.push(total);
    }
  }
  return total ? { points, lengths, total } : null;
}
export function position(track: Track, fraction: number) {
  const { points, lengths, total } = track;
  const d = Math.max(0, Math.min(fraction, 1)) * total;
  let lo = 1,
    hi = points.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (lengths[mid] < d) lo = mid + 1;
    else hi = mid;
  }
  const a = points[lo - 1],
    b = points[lo],
    p = (d - lengths[lo - 1]) / (lengths[lo] - lengths[lo - 1]);
  return {
    latitude: a.latitude + (b.latitude - a.latitude) * p,
    longitude: a.longitude + (b.longitude - a.longitude) * p,
  };
}
export function playback(
  status: string | null,
  elapsed: number,
  seconds: number,
  ageMs: number,
) {
  if (
    !Number.isFinite(elapsed + seconds + ageMs) ||
    ageMs < 0 ||
    ageMs > staleAfter ||
    seconds <= 0 ||
    elapsed < 0
  )
    return null;
  const fraction =
    status === "arrived"
      ? 1
      : Math.min(1, ((elapsed + ageMs / 1000) * speed) / seconds);
  const remaining = Math.ceil((1 - fraction) * seconds);
  const advance =
    status === "accepted" && fraction >= 0.15
      ? "arriving"
      : status === "arriving" && fraction === 1
        ? "arrived"
        : status === "inProgress" && fraction === 1
          ? "completed"
          : null;
  return { fraction, remaining, advance };
}
export function clockText(seconds: number) {
  return [Math.floor(seconds / 60), seconds % 60]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
}
export type TrackProps = {
  follow?: boolean;
  track: Track;
  car: Point;
  destination: string;
  vehicle: string;
};
