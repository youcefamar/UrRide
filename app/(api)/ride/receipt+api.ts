import { requireSession } from "@/lib/session.server";
import { getSql } from "@/lib/database";
import { localDriverSimulator } from "@/lib/simulator.server";
import { validRating } from "@/lib/receipt";

export async function POST(request: Request) {
  const user = await requireSession(request);
  if (typeof user !== "string") return user;
  const { rideId, action, rating } =
    (await request.json().catch(() => null)) ?? {};
  if (
    !Number.isSafeInteger(rideId) ||
    rideId < 1 ||
    rideId > 2147483647 ||
    !(action === "collect" || (action === "rate" && validRating(rating)))
  )
    return Response.json({ error: "INVALID_RECEIPT_ACTION" }, { status: 400 });
  if (action === "collect" && !localDriverSimulator())
    return Response.json({ error: "DRIVER_REQUIRED" }, { status: 403 });

  const sql = getSql();
  if (action === "collect") {
    const [real] =
      await sql`SELECT 1 FROM rides r JOIN drivers d ON d.id=r.driver_id WHERE r.ride_id=${rideId} AND r.user_id=${user} AND d.clerk_id IS NOT NULL`;
    if (real)
      return Response.json({ error: "DRIVER_REQUIRED" }, { status: 403 });
  }
  // A conditional update serializes competing requests. Neither action accepts a client price or driver ID.
  if (action === "collect") {
    await sql`UPDATE rides SET payment_status='paid',cash_collected_at=clock_timestamp(),
 cash_collected_by=driver_id
 WHERE ride_id=${rideId} AND user_id=${user} AND ride_status='completed'
 AND payment_method='cash' AND fare_dzd>0 AND payment_status='due'
 AND EXISTS (SELECT 1 FROM drivers d WHERE d.id=rides.driver_id AND d.clerk_id IS NULL)
 AND cash_collected_at IS NULL AND cash_collected_by IS NULL`;
  } else {
    await sql`UPDATE rides SET user_rating_for_driver=${rating}
 WHERE ride_id=${rideId} AND user_id=${user} AND ride_status='completed'
 AND payment_method='cash' AND fare_dzd>0 AND payment_status IN ('paid','due')
 AND user_rating_for_driver IS NULL`;
  }
  // Identical retries return the original confirmation, including its first timestamp.
  const [ride] =
    await sql`SELECT ride_id, fare_dzd, payment_status, cash_collected_by,
 cash_collected_at,user_rating_for_driver FROM rides
 WHERE ride_id=${rideId} AND user_id=${user} AND ride_status='completed'
 AND payment_method='cash' AND fare_dzd>0 AND payment_status IN ('paid','due')`;
  if (!ride) return Response.json({ error: "NO_RECEIPT" }, { status: 404 });
  if (
    action === "rate"
      ? ride.user_rating_for_driver !== rating
      : ride.payment_status !== "paid"
  )
    return Response.json({ error: "RECEIPT_CONFLICT" }, { status: 409 });
  return Response.json({ data: ride });
}
