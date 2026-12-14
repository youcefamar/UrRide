import { requireSession } from "@/lib/session.server";
import { getSql } from "@/lib/database";

export async function GET(request: Request) {
  const clerkId = await requireSession(request);
  if (typeof clerkId !== "string") return clerkId;
    try{
        const sql = getSql();

        const response = await sql `SELECT * FROM drivers WHERE is_available ORDER BY id LIMIT 6`;

        return Response.json({ data: response });
    } catch (error) {
        console.error("Error fetching drivers:", error);
        return Response.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
