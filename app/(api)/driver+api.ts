import { getSql } from "@/lib/database";

export async function GET() {
    try{
        const sql = getSql();

        const response = await sql `SELECT * FROM drivers`;

        return Response.json({ data: response });
    } catch (error) {
        console.error("Error fetching drivers:", error);
        return Response.json({ error: "Internal Server Error" }, { status: 500 });
    }
}