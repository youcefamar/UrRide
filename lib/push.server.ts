import { getSql } from "@/lib/database";

const alerts = {
  requested: [
    "New ride request",
    "Nouvelle demande de course",
    "طلب رحلة جديد",
  ],
  accepted: [
    "Your driver accepted the ride",
    "Votre chauffeur a accepté la course",
    "قبل السائق طلبك",
  ],
  arriving: [
    "Your driver is on the way",
    "Votre chauffeur est en route",
    "السائق في الطريق إليك",
  ],
  arrived: [
    "Your driver has arrived",
    "Votre chauffeur est arrivé",
    "وصل السائق إلى نقطة الانطلاق",
  ],
  cancelled: ["Ride cancelled", "Course annulée", "تم إلغاء الرحلة"],
  declined: [
    "The driver declined your request",
    "Le chauffeur a refusé votre demande",
    "رفض السائق طلبك",
  ],
  completed: ["Trip completed", "Course terminée", "انتهت الرحلة"],
  paid: [
    "Cash payment confirmed",
    "Paiement en espèces confirmé",
    "تم تأكيد الدفع نقدًا",
  ],
  message: [
    "New trip message",
    "Nouveau message de course",
    "رسالة جديدة بخصوص الرحلة",
  ],
};

type Device = { token: string; lang: "ar" | "fr" | "en"; driver: boolean };

// Resolve the other participant on the server. Never forward chat or route details.
export async function notifyTrip(
  rideId: number,
  actor: string,
  event: keyof typeof alerts,
) {
  try {
    const sql = getSql();
    const devices: Device[] = await sql`
      SELECT p.token,p.lang,p.user_id=d.clerk_id AS driver
      FROM rides r JOIN drivers d ON d.id=r.driver_id
      JOIN push_devices p ON p.user_id=CASE
        WHEN r.user_id=${actor} THEN d.clerk_id
        WHEN d.clerk_id=${actor} THEN r.user_id END
      WHERE r.ride_id=${rideId} AND p.user_id<>${actor}
      AND p.refreshed_at > now()-interval '30 days'
      ORDER BY p.refreshed_at DESC LIMIT 10`;
    if (!devices.length) return;
    const key = process.env.EXPO_ACCESS_TOKEN;
    const response = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(key ? { Authorization: "Bearer " + key } : {}),
      },
      signal: AbortSignal.timeout(2500),
      body: JSON.stringify(
        devices.map(({ token, lang, driver }) => ({
          to: token,
          title: "UrRide",
          body: alerts[event][{ en: 0, fr: 1, ar: 2 }[lang]],
          sound: "default",
          channelId: "rides",
          priority: "high",
          ttl: event === "requested" ? 90 : 300,
          data: { event, driver },
        })),
      ),
    });
    if (!response.ok) throw Error();
    const { data } = await response.json();
    for (const [index, ticket] of data.entries()) {
      if (ticket.details?.error === "DeviceNotRegistered") {
        await sql`DELETE FROM push_devices WHERE token=${devices[index].token}`;
      } else if (ticket.status !== "ok")
        console.warn("Push ticket rejected", event);
    }
  } catch {
    // The ride mutation already committed. A notification failure must not prompt a retry.
    console.warn("Could not send trip notification", event);
  }
}
