import { localDriverSimulator } from "@/lib/simulator.server";
import { requireSession } from "@/lib/session.server";
import { getSql } from "@/lib/database";

export async function GET(request: Request) {
  const clerkId = await requireSession(request);
  if (typeof clerkId !== "string") return clerkId;
  try {
    const sql = getSql();

    const response =
      await sql`SELECT id,first_name,last_name,car_seats,rating FROM drivers WHERE is_available AND clerk_id IS NULL AND ${localDriverSimulator()}::boolean AND NOT EXISTS (SELECT 1 FROM drivers WHERE clerk_id IS NOT NULL) ORDER BY id LIMIT 6`;

    return Response.json({ data: response });
  } catch (error) {
    console.error("Error fetching drivers:", error);
    return Response.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
