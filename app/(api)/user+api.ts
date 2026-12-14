import { requireSession } from "@/lib/session.server";
import { getSql } from "@/lib/database";

export async function POST(request: Request) {
  const clerkId = await requireSession(request);
  if (typeof clerkId !== "string") return clerkId;
  try {
    const sql = getSql();
    const { name, email, clerkId: claimedId } = await request.json();
    if (claimedId != null && claimedId !== clerkId) return Response.json({ error: "Forbidden" }, { status: 403 });

    if (!name || !email) {
      return Response.json(
        { error: "Missing required fields" },
        { status: 400 },
      );
    }

    const existingUser = await sql`SELECT * FROM users WHERE clerk_id = ${clerkId}`;
    if (existingUser.length > 0) {
      return Response.json({ data: existingUser[0] }, { status: 200 });
    }

    const response = await sql`
      INSERT INTO users (
        name, 
        email, 
        clerk_id
      ) 
      VALUES (
        ${name}, 
        ${email},
        ${clerkId}
      )
      RETURNING *;`;

    return Response.json({ data: response[0] }, { status: 201 });
  } catch (error) {
    console.error("Error creating user:", error);
    return Response.json({ error: "Internal Server Error" }, { status: 500 });
  }
}