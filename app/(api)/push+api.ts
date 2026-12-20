import { requireSession } from "@/lib/session.server";
import { getSql } from "@/lib/database";

async function register(request: Request, remove: boolean) {
  const user = await requireSession(request);
  if (typeof user !== "string") return user;
  const { token, lang } = (await request.json().catch(() => null)) ?? {};
  if (
    typeof token !== "string" ||
    !/^Expo(?:nent)?PushToken\[[\w-]{1,200}\]$/.test(token) ||
    (!remove && !["ar", "en", "fr"].includes(lang))
  )
    return Response.json({ error: "INVALID_DEVICE" }, { status: 400 });
  const sql = getSql();
  if (remove) {
    await sql`DELETE FROM push_devices WHERE token=${token} AND user_id=${user}`;
  } else {
    await sql`INSERT INTO push_devices(token,user_id,lang) VALUES(${token},${user},${lang})
      ON CONFLICT(token) DO UPDATE SET user_id=excluded.user_id,lang=excluded.lang,refreshed_at=now()`;
  }
  return Response.json({ ok: true });
}

export const POST = (request: Request) => register(request, false);
export const DELETE = (request: Request) => register(request, true);
