import { requireSession } from "@/lib/session.server";
import { getSql } from "@/lib/database";
import { validPoint } from "@/lib/fares.server";
import { inAlgeria } from "@/lib/area.server";
import { labels } from "@/lib/savedPlaces";

export async function GET(request: Request) {
  const user = await requireSession(request);
  if (typeof user !== "string") return user;
  const sql = getSql();
  const data =
    await sql`SELECT label,address,latitude,longitude FROM saved_places WHERE user_id=${user}`;
  return Response.json(
    { data },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

async function change(request: Request, remove: boolean) {
  const user = await requireSession(request);
  if (typeof user !== "string") return user;
  const { label, place } = (await request.json().catch(() => null)) ?? {};
  if (
    !labels.includes(label) ||
    (!remove && (!validPoint(place) || place.address.includes("\0")))
  )
    return Response.json({ error: "INVALID_PLACE" }, { status: 400 });
  const sql = getSql();
  if (remove) {
    await sql`DELETE FROM saved_places WHERE user_id=${user} AND label=${label}`;
  } else {
    if (!inAlgeria(place))
      return Response.json({ error: "OUTSIDE_DZ" }, { status: 400 });
    await sql`INSERT INTO saved_places(user_id,label,address,latitude,longitude)
      VALUES(${user},${label},${place.address.trim()},${place.latitude},${place.longitude})
      ON CONFLICT(user_id,label) DO UPDATE SET address=excluded.address,
      latitude=excluded.latitude,longitude=excluded.longitude`;
  }
  return Response.json({ ok: true });
}

export const POST = (request: Request) => change(request, false);
export const DELETE = (request: Request) => change(request, true);
