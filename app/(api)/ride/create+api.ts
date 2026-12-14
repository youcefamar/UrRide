import { requireSession } from "@/lib/session.server";
import { getSql } from "@/lib/database";

export async function POST(request: Request) {
  const clerkId = await requireSession(request);
  if (typeof clerkId !== "string") return clerkId;
    try {
        const body = await request.json();
        const {
            origin_address,
            destination_address,
            origin_latitude,
            origin_longitude,
            destination_latitude,
            destination_longitude,
            ride_time,
            fare_price,
            payment_status,
            driver_id,
        } = body;
        if (body.user_id != null && body.user_id !== clerkId) return Response.json({ error: "Forbidden" }, { status: 403 });

        if (
            !origin_address ||
            !destination_address ||
            origin_latitude === undefined || origin_latitude === null ||
            origin_longitude === undefined || origin_longitude === null ||
            destination_latitude === undefined || destination_latitude === null ||
            destination_longitude === undefined || destination_longitude === null ||
            ride_time === undefined || ride_time === null ||
            fare_price === undefined || fare_price === null ||
            !payment_status ||
            !driver_id ||
            !Number.isFinite(Number(fare_price)) || Number(fare_price) <= 0
        ) {
            return Response.json(
                {error: "Missing required fields"},
                {status: 400},
            );
        }

        const sql = getSql();

        const response = await sql`
        INSERT INTO rides ( 
          origin_address, 
          destination_address, 
          origin_latitude, 
          origin_longitude, 
          destination_latitude, 
          destination_longitude, 
          ride_time, 
          fare_price, 
          payment_status, 
          driver_id, 
          user_id
        ) VALUES (
          ${origin_address},
          ${destination_address},
          ${origin_latitude},
          ${origin_longitude},
          ${destination_latitude},
          ${destination_longitude},
          ${ride_time},
          ${fare_price},
          ${payment_status},
          ${driver_id},
          ${clerkId}
        )
        RETURNING *;
        `;

        return Response.json({data: response[0]}, {status: 201});
    } catch (error) {
        console.error("Error inserting data into recent_rides:", error);
        return Response.json({error: "Internal Server Error"}, {status: 500});
    }
}