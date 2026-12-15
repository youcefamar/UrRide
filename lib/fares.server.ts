export const rates = {
  version: "dz-trial-1",
  base: 100,
  perKm: 30,
  perMinute: 5,
  minimum: 200,
  step: 10,
};

export function fareDzd(metres: number, seconds: number) {
  if (![metres, seconds].every((n) => Number.isSafeInteger(n) && n > 0)) {
    throw new Error("Invalid passenger route");
  }
  const { base, perKm, perMinute, minimum, step } = rates;
  const raw = base + (metres * perKm) / 1000 + (seconds * perMinute) / 60;
  return Math.max(minimum, step * Math.round(raw / step));
}

type Point = { latitude: number; longitude: number; address: string };
export function validPoint(point: Point) {
  return (
    Number.isFinite(point?.latitude) &&
    Math.abs(point.latitude) <= 90 &&
    Number.isFinite(point.longitude) &&
    Math.abs(point.longitude) <= 180 &&
    typeof point.address === "string" &&
    point.address.trim().length > 0 &&
    point.address.length <= 512
  );
}

type Coords = Pick<Point, "latitude" | "longitude">;
async function directions(from: Coords, to: Coords) {
  const key =
    process.env.GOOGLE_DIRECTIONS_KEY || process.env.EXPO_PUBLIC_GOOGLE_API_KEY;
  if (!key) throw new Error("Directions unavailable");
  const query = new URLSearchParams({
    origin: [from.latitude, from.longitude].join(","),
    destination: [to.latitude, to.longitude].join(","),
    key,
  });
  const response = await fetch(
    "https://maps.googleapis.com/maps/api/directions/json?" + query,
    { signal: AbortSignal.timeout(12000) },
  );
  if (!response.ok) throw new Error("Directions unavailable");
  const data = await response.json();
  const leg = data?.routes?.[0]?.legs?.[0];
  if (
    data?.status !== "OK" ||
    !Number.isSafeInteger(leg?.duration?.value) ||
    leg.duration.value <= 0
  )
    throw new Error("No route");
  return {
    line: data.routes[0].overview_polyline?.points as string | undefined,
    metres: leg.distance?.value as number,
    seconds: leg.duration.value as number,
  };
}

export async function priceRoute<T extends Coords>(
  pickup: Point,
  destination: Point,
  drivers: T[],
) {
  const { metres, seconds, line } = await directions(pickup, destination);
  const fare = fareDzd(metres, seconds);
  const pickups = await Promise.allSettled(
    drivers.map(async (driver) => {
      const approach = await directions(driver, pickup);
      return {
        ...driver,
        ...(approach.line
          ? { approach: { line: approach.line, seconds: approach.seconds } }
          : {}),
        pickupMinutes: Math.ceil(approach.seconds / 60),
      };
    }),
  );
  return {
    line,
    metres,
    seconds,
    fare,
    available: pickups.flatMap((r) =>
      r.status === "fulfilled" ? [r.value] : [],
    ),
  };
}
