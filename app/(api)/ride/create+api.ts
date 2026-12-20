import { notifyTrip } from "@/lib/push.server";
import { localDriverSimulator } from "@/lib/simulator.server";
import { requireSession } from "@/lib/session.server";
import { getSql } from "@/lib/database";

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  const user = await requireSession(request);
  if (typeof user !== "string") return user;
  const body = await request.json().catch(() => null);
  if (body?.user_id != null && body.user_id !== user)
    return Response.json({ error: "Forbidden" }, { status: 403 });
  const { quoteId, requestId, driverId } = body ?? {};
  if (
    typeof quoteId !== "string" ||
    !uuid.test(quoteId) ||
    typeof requestId !== "string" ||
    !uuid.test(requestId) ||
    !Number.isSafeInteger(driverId) ||
    driverId < 1
  ) {
    return Response.json({ error: "Missing booking details" }, { status: 400 });
  }

  const sql = getSql();
  await sql`SELECT expire_requests()`;
  // One atomic insert. Unique indexes protect both the quote and the retry key.
  const [ride] = await sql`INSERT INTO rides (
    origin_address,destination_address,origin_latitude,origin_longitude,
    destination_latitude,destination_longitude,ride_time,fare_dzd,
    payment_method,payment_status,ride_status,driver_id,user_id,quote_id,request_id
  )
  SELECT q.route->>'from',q.route->>'to',(q.route->>'fromLat')::float8,(q.route->>'fromLng')::float8,
    (q.route->>'toLat')::float8,(q.route->>'toLng')::float8,ceil(q.duration_s / 60.0)::int,q.fare_dzd,
    'cash','due','requested',d.id,q.user_id,q.id,${requestId}
  FROM ride_quotes q JOIN drivers d ON d.id = ${driverId} AND d.is_available
  WHERE q.id = ${quoteId} AND q.user_id = ${user} AND q.expires_at > now()
    AND ((d.clerk_id IS NOT NULL AND d.clerk_id<>${user} AND d.position_at>now()-interval '45 seconds')
    OR (${localDriverSimulator()}::boolean AND d.clerk_id IS NULL AND NOT EXISTS(SELECT 1 FROM drivers WHERE clerk_id IS NOT NULL)))
    AND q.driver_ids @> jsonb_build_array(d.id)
  ON CONFLICT DO NOTHING
  RETURNING ride_id,fare_dzd,payment_method,payment_status,ride_status`;
  if (ride) {
    await notifyTrip(ride.ride_id, user, "requested");
    return Response.json({ data: ride }, { status: 201 });
  }

  // A client may retry after the first response was lost, even after expiry.
  const [existing] =
    await sql`SELECT ride_id,fare_dzd,payment_method,payment_status,ride_status
    FROM rides WHERE user_id=${user} AND request_id=${requestId} AND quote_id=${quoteId} AND driver_id=${driverId}`;
  if (existing) return Response.json({ data: existing });
  const [active] =
    await sql`SELECT ride_id FROM rides WHERE user_id=${user} AND ride_status IN ('requested','accepted','arriving','arrived','inProgress')`;
  if (active) return Response.json({ error: "ACTIVE_RIDE" }, { status: 409 });
  return Response.json(
    { error: "Quote or driver no longer available" },
    { status: 409 },
  );
}
