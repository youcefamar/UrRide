import { localDriverSimulator } from "@/lib/simulator.server";
import { inAlgeria } from "@/lib/area.server";
import { getSql } from "@/lib/database";
import { requireSession } from "@/lib/session.server";
import { generateMarkersFromData } from "@/lib/map";
import { priceRoute, rates, validPoint } from "@/lib/fares.server";

export async function POST(request: Request) {
  const user = await requireSession(request);
  if (typeof user !== "string") return user;
  const { pickup, destination } =
    (await request.json().catch(() => null)) ?? {};
  if (!validPoint(pickup) || !validPoint(destination)) {
    return Response.json({ error: "Invalid route" }, { status: 400 });
  }
  if (!inAlgeria(pickup) || !inAlgeria(destination))
    return Response.json({ error: "OUTSIDE_DZ" }, { status: 400 });
  const sql = getSql();
  await sql`SELECT expire_requests()`;
  const data =
    await sql`SELECT id, first_name,last_name,profile_image_url,car_image_url,car_seats,coalesce((SELECT round(avg(user_rating_for_driver),1) FROM rides WHERE driver_id=drivers.id AND ride_status='completed'),rating) AS rating,
    latitude,longitude
    FROM drivers WHERE is_available AND (
      (clerk_id IS NOT NULL AND clerk_id<>${user} AND position_at>now()-interval '45 seconds')
      OR (${localDriverSimulator()}::boolean AND clerk_id IS NULL AND NOT EXISTS(SELECT 1 FROM drivers WHERE clerk_id IS NOT NULL))
    ) AND NOT EXISTS (SELECT 1 FROM rides WHERE driver_id=drivers.id AND ride_status IN ('requested','accepted','arriving','arrived','inProgress')) ORDER BY (latitude-${pickup.latitude})^2+(longitude-${pickup.longitude})^2,id LIMIT 6`;
  if (!data.length)
    return Response.json({ error: "NO_DRIVERS" }, { status: 404 });
  const drivers = generateMarkersFromData({
    data,
    userLatitude: pickup.latitude,
    userLongitude: pickup.longitude,
  });
  const result = await priceRoute(pickup, destination, drivers).catch(
    () => null,
  );
  if (!result?.available.length)
    return Response.json({ error: "No routes available" }, { status: 422 });
  const { metres, seconds, fare, available } = result;
  // Only store validated route fields. All price and driver data comes from the server.
  const route = JSON.stringify({
    line: result.line,
    approaches: Object.fromEntries(available.map((d) => [d.id, d.approach])),
    from: pickup.address.trim(),
    to: destination.address.trim(),
    fromLat: pickup.latitude,
    fromLng: pickup.longitude,
    toLat: destination.latitude,
    toLng: destination.longitude,
  });
  await sql`DELETE FROM ride_quotes q WHERE expires_at < now() - interval '1 day'
    AND NOT EXISTS (SELECT 1 FROM rides r WHERE r.quote_id = q.id)`;
  const [quote] =
    await sql`INSERT INTO ride_quotes (user_id,route,driver_ids,fare_dzd,distance_m,duration_s,rate_version)
    VALUES (${user}, ${route}::text::jsonb, ${JSON.stringify(available.map((d) => d.id))}::text::jsonb, ${fare}, ${metres}, ${seconds}, ${rates.version})
    RETURNING id, expires_at, gen_random_uuid() AS request_id`;
  return Response.json({
    data: available.map(({ approach, ...driver }) => ({
      ...driver,
      // Do not expose a driver’s precise location before acceptance.
      latitude: Math.round(driver.latitude * 100) / 100,
      longitude: Math.round(driver.longitude * 100) / 100,
      quoteId: quote.id,
      requestId: quote.request_id,
      expiresAt: quote.expires_at,
      fareDzd: fare,
      distanceM: metres,
      durationS: seconds,
    })),
  });
}
