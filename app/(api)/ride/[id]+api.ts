import { requireSession } from "@/lib/session.server";
import { getSql } from "@/lib/database";

export async function GET(request: Request, params: { id: string }) {
  const clerkId = await requireSession(request);
  if (typeof clerkId !== "string") return clerkId;
  if (!params?.id)
    return Response.json({ error: "Missing required fields" }, { status: 400 });

  if (params.id !== clerkId)
    return Response.json({ error: "Forbidden" }, { status: 403 });
  try {
    const sql = getSql();
    await sql`SELECT expire_requests()`;
    const response = await sql`
        SELECT
            rides.ride_id,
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
            rides.payment_status,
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
        INNER JOIN
            drivers ON rides.driver_id = drivers.id
        WHERE 
            rides.user_id = ${clerkId}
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
