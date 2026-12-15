import { localDriverSimulator } from "@/lib/simulator.server";
import { requireSession } from "@/lib/session.server";
import { getSql } from "@/lib/database";

export async function GET(request: Request, params: { id: string }) {
  const clerkId = await requireSession(request);
  if (typeof clerkId !== "string") return clerkId;
  if (!params?.id)
    return Response.json({ error: "Missing required fields" }, { status: 400 });

  if (params.id !== clerkId)
    return Response.json({ error: "Forbidden" }, { status: 403 });
  const filter = new URL(request.url).searchParams.get("rideId");
  const rideId = filter === null ? null : Number(filter);
  if (
    rideId !== null &&
    (!Number.isInteger(rideId) || rideId < 1 || rideId > 2147483647)
  )
    return Response.json({ error: "INVALID_RIDE" }, { status: 400 });
  try {
    const sql = getSql();
    await sql`SELECT expire_requests()`;
    const response = await sql`
        SELECT
            rides.ride_id,rides.driver_id, (drivers.clerk_id IS NULL AND ${localDriverSimulator()}::boolean) AS simulator_enabled,
            CASE WHEN drivers.clerk_id IS NOT NULL AND rides.ride_status IN ('accepted','arriving','arrived','inProgress') THEN
             json_build_object('vehicle',drivers.vehicle,'plate',drivers.plate,
             'latitude',CASE WHEN drivers.is_available AND drivers.position_at>now()-interval '30 seconds' THEN drivers.latitude END,
             'longitude',CASE WHEN drivers.is_available AND drivers.position_at>now()-interval '30 seconds' THEN drivers.longitude END,'age',extract(epoch from now()-drivers.position_at),
             'line', CASE WHEN rides.ride_status='inProgress' THEN q.route->>'line' ELSE q.route->'approaches'->(rides.driver_id::text)->>'line' END) END AS live,
            CASE WHEN rides.ride_status IN ('accepted','arriving','arrived','inProgress')
                AND rides.simulated_leg_start IS NOT NULL THEN
              json_build_object(
                'elapsed',extract(epoch FROM now()-rides.simulated_leg_start),
                'line',CASE WHEN rides.ride_status='inProgress' THEN q.route->>'line'
                  ELSE q.route->'approaches'->(rides.driver_id::text)->>'line' END,
                'seconds',CASE WHEN rides.ride_status='inProgress' THEN q.duration_s
                  ELSE (q.route->'approaches'->(rides.driver_id::text)->>'seconds')::int END
              ) END AS simulation,
            rides.origin_address,
            rides.destination_address,
            rides.origin_latitude,
            rides.origin_longitude,
            rides.destination_latitude,
            rides.destination_longitude,
            rides.ride_time,
            rides.fare_dzd,
            rides.payment_method,
            rides.ride_status,rides.cancellation_reason,
            rides.payment_status,rides.cash_collected_at,rides.cash_collected_by,rides.user_rating_for_driver,
            rides.created_at,
            json_build_object(
                'driver_id', drivers.id,
                'first_name', drivers.first_name,
                'last_name', drivers.last_name,
                'profile_image_url', drivers.profile_image_url,
                'car_image_url', drivers.car_image_url,
                'car_seats', drivers.car_seats,
                'rating', drivers.rating
            ) AS driver 
        FROM 
            rides
        LEFT JOIN ride_quotes q ON q.id=rides.quote_id
        INNER JOIN
            drivers ON rides.driver_id = drivers.id
        WHERE 
            rides.user_id = ${clerkId}
            AND (${rideId}::integer IS NULL OR rides.ride_id=${rideId}::integer)
        ORDER BY 
            rides.created_at DESC;
        `;

    return Response.json(
      { data: response },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    console.error("Error fetching recent rides:", error);
    return Response.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
