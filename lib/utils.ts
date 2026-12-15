import type { Ride } from "@/types/type";

export const sortRides = (rides: Ride[]): Ride[] => {
  return [...rides].sort((a, b) => {
    const dateA = new Date(a.created_at).getTime();
    const dateB = new Date(b.created_at).getTime();
    return dateB - dateA;
  });
};

export function formatDzd(amount: number, locale = "en-DZ") {
  return (
    new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(amount) +
    " DZD"
  );
}
export const ltr = (value: string) => "\u2066" + value + "\u2069";
export const isolate = (value: string) => "\u2068" + value + "\u2069";
export function formatPhone(phone?: string | null) {
  if (!phone) return "";
  const digits = phone
    .replace(/[ ()-]/g, "")
    .replace(/^00213/, "+213")
    .replace(/^0(?=\d{9}$)/, "+213");
  return digits.replace(
    /^\+213(\d{3})(\d{2})(\d{2})(\d{2})$/,
    "+213 $1 $2 $3 $4",
  );
}
