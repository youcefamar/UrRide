import { requireSession } from "@/lib/session.server";
import { inAlgeria } from "@/lib/area.server";

export async function POST(request: Request) {
  const user = await requireSession(request);
  if (typeof user !== "string") return user;
  const { lang, input, id } = (await request.json().catch(() => null)) ?? {};
  const key =
    process.env.GOOGLE_PLACES_KEY || process.env.EXPO_PUBLIC_GOOGLE_API_KEY;
  if (!key)
    return Response.json({ error: "PLACES_UNAVAILABLE" }, { status: 503 });
  const language = lang === "ar" || lang === "fr" ? lang : "en";
  const details = typeof id === "string" && id.length > 0 && id.length < 512;
  if (
    !details &&
    (typeof input !== "string" || input.trim().length < 2 || input.length > 200)
  )
    return Response.json({ error: "INVALID_SEARCH" }, { status: 400 });
  const params = new URLSearchParams({ language, key });
  if (details) {
    params.set("place_id", id);
    params.set("fields", "geometry,formatted_address");
  } else {
    params.set("input", input.trim());
    params.set("components", "country:dz");
  }
  try {
    const res = await fetch(
      "https://maps.googleapis.com/maps/api/place/" +
        (details ? "details" : "autocomplete") +
        "/json?" +
        params,
      { signal: AbortSignal.timeout(8000) },
    );
    const payload = await res.json();
    if (!res.ok || !["OK", "ZERO_RESULTS"].includes(payload.status))
      throw Error();
    if (!details)
      return Response.json({
        data: (payload.predictions ?? []).map(
          (p: { place_id: string; description: string }) => ({
            id: p.place_id,
            address: p.description,
          }),
        ),
      });
    const { lat, lng } = payload.result.geometry.location;
    const point = {
      latitude: lat,
      longitude: lng,
      address: payload.result.formatted_address,
    };
    if (!inAlgeria(point))
      return Response.json({ error: "OUTSIDE_DZ" }, { status: 400 });
    return Response.json({ data: point });
  } catch {
    return Response.json({ error: "PLACES_UNAVAILABLE" }, { status: 502 });
  }
}
