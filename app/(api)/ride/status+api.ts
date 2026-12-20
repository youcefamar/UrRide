import { notifyTrip } from "@/lib/push.server";
import { localDriverSimulator } from "@/lib/simulator.server";
import { requireSession } from "@/lib/session.server";
import { getSql } from "@/lib/database";
import { transition } from "@/lib/trip";

export async function POST(request: Request) {
  const user = await requireSession(request);
  if (typeof user !== "string") return user;
  const body = await request.json().catch(() => null);
  if (!Number.isSafeInteger(body?.rideId) || body.rideId < 1)
    return Response.json({ error: "INVALID_RIDE" }, { status: 400 });
  const sql = getSql();
  await sql`SELECT expire_requests()`;
  const [ride] =
    await sql`SELECT ride_status, d.clerk_id IS NULL AS fixture FROM rides JOIN drivers d ON rides.driver_id=d.id WHERE ride_id=${body.rideId} AND user_id=${user}`;
  if (!ride) return Response.json({ error: "NOT_FOUND" }, { status: 404 });
  const change = transition(
    ride.ride_status,
    body,
    ride.fixture && localDriverSimulator(),
  );
  if (change) {
    // Match the previous state so concurrent taps and stale clients cannot skip a stop.
    const [updated] =
      await sql`UPDATE rides SET ride_status=${change.ride_status},
 simulated_leg_start=CASE WHEN ${change.ride_status} IN ('accepted','inProgress') THEN now() ELSE simulated_leg_start END,
 cancellation_reason=${change.cancellation_reason},cancelled_by=${change.cancelled_by},
 payment_status=CASE WHEN ${change.ride_status}='cancelled' THEN 'void' ELSE payment_status END
 WHERE ride_id=${body.rideId} AND user_id=${user} AND ride_status=${body.expected}
 AND (ride_status!='requested' OR created_at>clock_timestamp()-interval '2 minutes')
 RETURNING ride_id,ride_status,payment_status,cancellation_reason`;
    if (updated) {
      if (updated.ride_status === "cancelled")
        await notifyTrip(body.rideId, user, "cancelled");
      return Response.json({ data: updated });
    }
  }
  return Response.json({ error: "STATE_CONFLICT" }, { status: 409 });
}
