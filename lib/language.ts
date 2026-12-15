import { ar } from "@/constants/ar";
import { fr } from "@/constants/fr";
import { en } from "@/constants/en";
import { create } from "zustand";
import { Alert, Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { useEffect } from "react";
import { formatDzd, isolate, ltr } from "./utils";

export const languages = { ar: "العربية", fr: "Français", en: "English" };
export type Language = keyof typeof languages;
const translations = { ar: { ...en, ...ar }, fr: { ...en, ...fr }, en };
const key = "urride.language";
export const useLanguage = create<{ lang: Language; ready: boolean }>(() => ({
  lang: "en",
  ready: false,
}));
function apply(lang: Language) {
  if (typeof document !== "undefined") {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }
  useLanguage.setState({ lang, ready: true });
}
export function useRestoreLanguage() {
  useEffect(() => {
    async function restore() {
      let value;
      try {
        value =
          Platform.OS === "web"
            ? localStorage.getItem(key) || document.documentElement.lang
            : await SecureStore.getItemAsync(key);
      } catch {}
      apply(value === "ar" || value === "fr" ? value : "en");
    }
    void restore();
  }, []);
  return useLanguage((s) => s.ready);
}
export async function chooseLanguage(lang: Language) {
  apply(lang);
  try {
    if (Platform.OS === "web") {
      localStorage.setItem(key, lang);
      document.cookie =
        "urride_language=" + lang + "; Path=/; Max-Age=31536000; SameSite=Lax";
    } else await SecureStore.setItemAsync(key, lang);
  } catch {
    notify(translations[lang].saveError);
  }
}
export function notify(message: string, detail?: string) {
  const t = translations[useLanguage.getState().lang];
  if (Platform.OS === "web")
    window.alert([message, detail].filter(Boolean).join("\n"));
  else Alert.alert(message, detail, [{ text: t.ok }]);
}
export function messages(lang: Language) {
  const words = translations[lang];
  const rtl = lang === "ar";
  const dir: "rtl" | "ltr" = rtl ? "rtl" : "ltr";
  const locale =
    lang === "ar" ? "ar-DZ-u-nu-latn" : lang === "fr" ? "fr-DZ" : "en-DZ";
  const duration = (n: number) => ltr(Math.ceil(n) + " " + words.minutes);
  return {
    ...words,
    lang,
    rtl,
    dir,
    locale,
    isolate,
    ltr,
    duration,
    price: (n: number) => ltr(formatDzd(n, locale)),
    distanceLabel: (metres: number) =>
      ltr(
        (metres / 1000).toLocaleString(locale, {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        }) +
          " " +
          words.distance,
      ),
    instructions: (amount: string) =>
      words.instructions.replace("{value}", amount),
    pickup: (n: number) => words.pickup.replace("{value}", duration(n)),
    seats: (n: number) => words.seats.replace("{value}", ltr(String(n))),
    dateLabel: (value: string) =>
      new Date(value).toLocaleString(locale, {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone: "Africa/Algiers",
      }),
  };
}
const cache = { ar: messages("ar"), fr: messages("fr"), en: messages("en") };
export function useT() {
  return useLanguage((s) => cache[s.lang]);
}
