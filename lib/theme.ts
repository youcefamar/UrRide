import { useEffect, useState } from "react";
import { Alert, Appearance, useColorScheme } from "react-native";
import * as SecureStore from "expo-secure-store";

const key = "urride.appearance";

export function useRestoreTheme() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    SecureStore.getItemAsync(key)
      .then((saved) => {
        if (saved === "light" || saved === "dark")
          Appearance.setColorScheme(saved);
      })
      .catch(() => console.warn("Could not load appearance preference"))
      .finally(() => setReady(true));
  }, []);
  return ready;
}

export function useNightMode() {
  return useColorScheme() === "dark";
}

export async function setNightMode(enabled: boolean) {
  const scheme = enabled ? "dark" : "light";
  Appearance.setColorScheme(scheme);
  try {
    await SecureStore.setItemAsync(key, scheme);
  } catch {
    Alert.alert(
      "Night mode",
      "Your choice applies now but couldn't be saved for next time.",
    );
  }
}
