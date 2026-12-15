import { useState, useMemo } from "react";
import { View } from "react-native";
import type { TrackProps, Point } from "@/lib/tracking";
import { useT } from "@/lib/language";
import Ionicons from "@expo/vector-icons/Ionicons";

const height = 218;
function project(p: Point) {
  return {
    x: (180 + p.longitude) / 360,
    y: (1 - Math.asinh(Math.tan((p.latitude * Math.PI) / 180)) / Math.PI) / 2,
  };
}
// Project the entire road and the moving car into the same north-up tile grid.
function viewport(points: Point[], width: number, position?: Point) {
  const path = points.map(project);
  let west = 1,
    east = 0,
    north = 1,
    south = 0;
  for (const p of position ? [...path, project(position)] : path) {
    west = Math.min(west, p.x);
    east = Math.max(east, p.x);
    north = Math.min(north, p.y);
    south = Math.max(south, p.y);
  }
  const scale = Math.min(
    (width - 68) / (east - west),
    (height - 76) / (south - north),
  );
  const z = Math.max(0, Math.min(18, Math.floor(Math.log2(scale / 256))));
  const tile = Math.max(256, Math.min(510, scale / 2 ** z)),
    size = tile * 2 ** z;
  const x0 = (size * (west + east)) / 2 - width / 2,
    y0 = (size * (south + north)) / 2 - height / 2;
  const tiles = [];
  for (let x = Math.floor(x0 / tile); x * tile < x0 + width; x++)
    for (let y = Math.floor(y0 / tile); y * tile < y0 + height; y++)
      tiles.push({
        src: "https://tile.openstreetmap.org/" + z + "/" + x + "/" + y + ".png",
        x: x * tile - x0,
        y: y * tile - y0,
      });
  const local = (p: { x: number; y: number }) => ({
    x: size * p.x - x0,
    y: size * p.y - y0,
  });
  const line = path
    .map(local)
    .map((p) => p.x + "," + p.y)
    .join(" ");
  return { tiles, tile, local, line, end: local(path[path.length - 1]) };
}
export default function TrackMap({
  follow,
  track,
  car,
  destination,
  vehicle,
}: TrackProps) {
  const [width, setWidth] = useState(0),
    [failed, setFailed] = useState(false);
  const t = useT();
  const frame = useMemo(
    () =>
      width > 80
        ? viewport(track.points, width, follow ? car : undefined)
        : null,
    [
      width,
      track,
      follow,
      follow ? car.latitude : null,
      follow ? car.longitude : null,
    ],
  );
  const pos = frame?.local(project(car));
  return (
    <View
      style={{
        height,
        direction: "ltr",
        overflow: "hidden",
        backgroundColor: "#e6f1ed",
      }}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      {frame && pos && (
        <div
          dir="ltr"
          style={{ position: "relative", height, width, overflow: "hidden" }}
        >
          {frame.tiles.map(({ src, x, y }) => (
            <img
              key={src}
              alt=""
              onError={() => setFailed(true)}
              src={src}
              style={{
                position: "absolute",
                insetInlineStart: x,
                insetBlockStart: y,
                width: frame.tile + 0.5,
                height: frame.tile + 0.5,
                maxWidth: "none",
              }}
            />
          ))}
          <svg
            width={width}
            height={height}
            style={{ position: "absolute", inset: 0 }}
            aria-label={destination}
          >
            <polyline
              points={frame.line}
              stroke="white"
              strokeWidth="8"
              fill="none"
              strokeLinejoin="round"
            />
            <polyline
              points={frame.line}
              stroke="#07835C"
              strokeWidth="4"
              fill="none"
              strokeLinejoin="round"
            />
            <circle
              cx={frame.end.x}
              cy={frame.end.y}
              r="7"
              fill="white"
              stroke="#075746"
              strokeWidth="4"
            />
          </svg>
          <div
            role="img"
            aria-label={vehicle}
            style={{
              position: "absolute",
              insetInlineStart: pos.x - 17,
              insetBlockStart: pos.y - 17,
              width: 34,
              height: 34,
              display: "grid",
              placeItems: "center",
              background: "#102B35",
              border: "2px solid white",
              borderRadius: 18,
              boxShadow: "0 2px 6px #14283655",
            }}
          >
            <Ionicons name="car-sport" color="white" size={20} />
          </div>
          <div
            style={{
              position: "absolute",
              insetInlineEnd: 0,
              insetBlockEnd: 0,
              fontSize: 11,
              background: "white",
              padding: 2,
            }}
          >
            {failed && <span dir={t.dir}>{t.noMap} · </span>}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
            >
              © OpenStreetMap contributors
            </a>
          </div>
        </div>
      )}
    </View>
  );
}
