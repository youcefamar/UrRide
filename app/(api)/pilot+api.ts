import { notifyTrip } from "@/lib/push.server";
import { requireSession } from "@/lib/session.server";
import { getSql } from "@/lib/database";
import { inAlgeria } from "@/lib/area.server";
import { nextStage } from "@/lib/trip";

const fail = (status: number) =>
  Response.json({ error: "PILOT_ACTION_FAILED" }, { status });
const data = (data: unknown) =>
  Response.json(
    { data },
    { headers: { "Cache-Control": "private, no-store" } },
  );

export async function GET(request: Request) {
  const user = await requireSession(request);
  if (typeof user !== "string") return user;
  const sql = getSql();
  const [driver] = await sql`SELECT id,first_name,last_name,vehicle,plate,
 (is_available AND position_at>now()-interval '45 seconds') AS online FROM drivers WHERE clerk_id=${user}`;
  if (!driver) return data({ driver: null, rides: [] });
  await sql`SELECT expire_requests()`;
  const rides =
    await sql`SELECT r.ride_id,r.ride_status,r.created_at,r.origin_address,r.destination_address,r.origin_latitude,r.origin_longitude,r.destination_latitude,r.destination_longitude,
 r.payment_status,r.fare_dzd,r.cash_collected_at,r.cancellation_reason,r.user_rating_for_driver
 FROM rides r JOIN drivers d ON d.id=r.driver_id
 WHERE d.clerk_id=${user} AND r.user_id<>${user} AND r.payment_method='cash'
 ORDER BY r.created_at DESC`;
  return data({ driver, rides });
}

export async function POST(request: Request) {
  const user = await requireSession(request);
  if (typeof user !== "string") return user;
  const sql = getSql();
  const body = await request.json().catch(() => null);
  const { action, rideId, latitude, longitude, expected } = body ?? {};
  const [driver] = await sql`SELECT id FROM drivers WHERE clerk_id=${user}`;
  if (!driver) return fail(403);
  if (action === "offline") {
    await sql`UPDATE drivers SET is_available=false,position_at=NULL,latitude=NULL,longitude=NULL WHERE clerk_id=${user}`;
    await sql`SELECT expire_requests()`;
    return data({ online: false });
  }
  if (action === "online" || action === "position") {
    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      !inAlgeria({ latitude, longitude })
    )
      return fail(400);
    const [updated] =
      await sql`UPDATE drivers SET latitude=${latitude},longitude=${longitude},position_at=now(),is_available=true
 WHERE clerk_id=${user} AND (is_available OR ${action}='online') RETURNING id`;
    return updated ? data({ online: true }) : fail(409);
  }
  if (!Number.isInteger(rideId) || rideId < 1 || rideId > 2147483647)
    return fail(400);
  await sql`SELECT expire_requests()`;
  if (action === "collect") {
    const [collected] =
      await sql`UPDATE rides r SET payment_status='paid',cash_collected_at=clock_timestamp(),cash_collected_by=d.id
 FROM drivers d WHERE r.ride_id=${rideId} AND r.driver_id=d.id AND d.clerk_id=${user} AND r.user_id<>${user}
 AND r.ride_status='completed' AND r.payment_method='cash' AND r.payment_status='due'
 AND r.fare_dzd>0 AND r.cash_collected_at IS NULL AND r.cash_collected_by IS NULL RETURNING ride_id`;
    if (collected) await notifyTrip(rideId, user, "paid");
    const [paid] =
      await sql`SELECT ride_id,cash_collected_at,fare_dzd,payment_status FROM rides
 WHERE ride_id=${rideId} AND driver_id=${driver.id} AND cash_collected_by=${driver.id} AND user_id<>${user}
 AND ride_status='completed' AND payment_status='paid'`;
    return paid ? data(paid) : fail(409);
  }
  const decline = action === "decline" && expected === "requested";
  const next = decline
    ? "cancelled"
    : action === "advance"
      ? nextStage(expected)
      : undefined;
  if (!next) return fail(400);
  const [ride] = await sql`UPDATE rides r SET ride_status=${next},
 payment_status=CASE WHEN ${decline} THEN 'void' ELSE r.payment_status END,
 cancellation_reason=CASE WHEN ${decline} THEN 'noDriver' ELSE NULL END,
 cancelled_by=CASE WHEN ${decline} THEN 'driver' ELSE NULL END
 FROM drivers d WHERE r.ride_id=${rideId} AND r.driver_id=d.id AND d.clerk_id=${user}
 AND r.user_id<>${user} AND r.ride_status=${expected}
 AND (r.ride_status!='requested' OR (r.created_at>clock_timestamp()-interval '2 minutes'
 AND (${decline} OR (d.is_available AND d.position_at>now()-interval '45 seconds'))))
 RETURNING ride_id,ride_status`;
  if (!ride) return fail(409);
  if (next !== "inProgress" && next !== "requested")
    await notifyTrip(rideId, user, next === "cancelled" ? "declined" : next);
  return data(ride);
}
