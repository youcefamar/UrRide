import { useLanguage, messages, notify } from "./language";
import { useEffect, useState } from "react";
import { Platform } from "react-native";
import { colorScheme, useColorScheme } from "nativewind";
import * as SecureStore from "expo-secure-store";

const key = "urride.appearance";

export function useRestoreTheme() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    (Platform.OS === "web"
      ? Promise.resolve().then(() => localStorage.getItem(key))
      : SecureStore.getItemAsync(key)
    )
      .then((saved) => {
        if (saved === "light" || saved === "dark") colorScheme.set(saved);
      })
      .catch(() => console.warn("Could not load appearance preference"))
      .finally(() => setReady(true));
  }, []);
  return ready;
}

export function useNightMode() {
  return useColorScheme().colorScheme === "dark";
}

export async function setNightMode(enabled: boolean) {
  const scheme = enabled ? "dark" : "light";
  colorScheme.set(scheme);
  try {
    if (Platform.OS === "web") localStorage.setItem(key, scheme);
    else await SecureStore.setItemAsync(key, scheme);
  } catch {
    notify(messages(useLanguage.getState().lang).saveError);
  }
}
