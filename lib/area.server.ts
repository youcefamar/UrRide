// Algeria MultiPolygon extracted from @geo-maps/countries-land-10m, © OpenStreetMap
// contributors, ODbL 1.0. See docs/algeria-boundary.md.
import polygons from "./algeria.json" with { type: "json" };

function insideRing(ring: number[][], x: number, y: number) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i],
      [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
      inside = !inside;
  }
  return inside;
}
export function inAlgeria({
  latitude: y,
  longitude: x,
}: {
  latitude: number;
  longitude: number;
}) {
  return polygons.some(
    ([outer, ...holes]) =>
      insideRing(outer, x, y) && !holes.some((h) => insideRing(h, x, y)),
  );
}
