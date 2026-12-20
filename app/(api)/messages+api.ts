import { notifyTrip } from "@/lib/push.server";
import { requireSession } from "@/lib/session.server";
import { getSql } from "@/lib/database";

async function thread(request: Request, send: boolean) {
  const user = await requireSession(request);
  if (typeof user !== "string") return user;
  if (!send && new URL(request.url).searchParams.has("arrival")) {
    const sql = getSql();
    const [ride] =
      await sql`SELECT ride_id FROM rides WHERE user_id=${user} AND ride_status='arrived'`;
    return Response.json(
      { data: ride?.ride_id ?? null },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  }
  const id = Number(new URL(request.url).searchParams.get("rideId"));
  const invalid = (status: number) =>
    Response.json({ error: "INVALID_THREAD" }, { status });
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) return invalid(400);
  const sql = getSql();
  if (send) {
    const body = (await request.json().catch(() => null))?.text;
    if (
      typeof body !== "string" ||
      !body.trim() ||
      body.length > 500 ||
      body.includes("\0")
    )
      return invalid(400);
    const [message] = await sql`INSERT INTO ride_messages(ride_id,sender,body)
 SELECT r.ride_id,${user},${body.trim()} FROM rides r JOIN drivers d ON r.driver_id=d.id
 WHERE r.ride_id=${id} AND d.clerk_id IS NOT NULL AND (r.user_id=${user} OR d.clerk_id=${user})
 AND r.ride_status IN ('accepted','arriving','arrived','inProgress') RETURNING id`;
    if (!message) return invalid(403);
    await notifyTrip(id, user, "message");
    return Response.json({ data: message });
  }
  const [thread] =
    await sql`SELECT (SELECT coalesce(json_agg(m ORDER BY m.id),'[]'::json)
 FROM (SELECT id,body,created_at,sender=${user} AS mine FROM ride_messages
 WHERE ride_id=r.ride_id ORDER BY id DESC LIMIT 100) m) AS messages
 FROM rides r JOIN drivers d ON d.id=r.driver_id WHERE r.ride_id=${id}
 AND d.clerk_id IS NOT NULL AND (r.user_id=${user} OR d.clerk_id=${user})
 AND r.ride_status IN ('accepted','arriving','arrived','inProgress')`;
  return thread
    ? Response.json(
        { data: thread.messages },
        { headers: { "Cache-Control": "private, no-store" } },
      )
    : invalid(403);
}
export const GET = (request: Request) => thread(request, false);
export const POST = (request: Request) => thread(request, true);
