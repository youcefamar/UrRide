import Constants, { ExecutionEnvironment } from "expo-constants";
import * as SecureStore from "expo-secure-store";
import { router } from "expo-router";
import { useEffect } from "react";
import { AppState, Linking, Platform } from "react-native";
import type { NotificationResponse, DevicePushToken } from "expo-notifications";
import { useApi } from "./fetch";
import { useT, type Language } from "./language";

type Api = ReturnType<typeof useApi>;
const storageKey = "urride.push";
// Expo Go and web keep the existing in-app arrival notice.
const notifications: typeof import("expo-notifications") | null =
  Platform.OS !== "web" &&
  Constants.executionEnvironment !== ExecutionEnvironment.StoreClient
    ? // eslint-disable-next-line @typescript-eslint/no-require-imports -- Static imports initialize native push listeners in Expo Go.
      require("expo-notifications")
    : null;
export const pushSupported = !!notifications;

notifications?.setNotificationHandler({
  handleNotification: async (notification) => {
    const show = notification.request.content.data?.event !== "arrived";
    return {
      shouldShowBanner: show,
      shouldShowList: show,
      shouldPlaySound: show,
      shouldSetBadge: false,
    };
  },
});

let generation = 0;
async function removeToken(api: Api, token: string) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  await api("/(api)/push", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
    signal: controller.signal,
  }).finally(() => clearTimeout(timeout));
}

export async function unregisterPush(api: Api) {
  generation++;
  if (!notifications) return;
  const token = await SecureStore.getItemAsync(storageKey);
  if (token) {
    await removeToken(api, token);
    await SecureStore.deleteItemAsync(storageKey);
  }
}

export async function syncPush(
  api: Api,
  lang: Language,
  prompt = false,
  devicePushToken?: DevicePushToken,
) {
  if (!notifications) return;
  const current = ++generation;
  if (Platform.OS === "android") {
    await notifications.setNotificationChannelAsync("rides", {
      name: "UrRide",
      importance: notifications.AndroidImportance.HIGH,
    });
  }
  let permission = await notifications.getPermissionsAsync();
  if (prompt && !permission.granted) {
    if (!permission.canAskAgain) return Linking.openSettings();
    permission = await notifications.requestPermissionsAsync();
  } else if (prompt && permission.granted) {
    return Linking.openSettings();
  }
  if (current !== generation) return;
  if (!permission.granted) return unregisterPush(api);
  const projectId =
    Constants.easConfig?.projectId ??
    Constants.expoConfig?.extra?.eas?.projectId;
  const { data: token } = await notifications.getExpoPushTokenAsync({
    projectId,
    devicePushToken,
  });
  const previous = await SecureStore.getItemAsync(storageKey);
  if (current !== generation) return;
  if (previous && previous !== token) await removeToken(api, previous);
  if (current !== generation) return;
  await SecureStore.setItemAsync(storageKey, token);
  if (current !== generation) return;
  await api("/(api)/push", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, lang }),
  });
}

function openNotification(response: NotificationResponse) {
  const { driver, event } = response.notification.request.content.data ?? {};
  if (typeof driver !== "boolean") return;
  notifications?.clearLastNotificationResponse();
  router.navigate(
    driver
      ? "/(root)/pilot"
      : event === "message"
        ? "/(root)/(tabs)/chat"
        : "/(root)/(tabs)/rides",
  );
}

export function useTripNotifications(userId?: string) {
  const api = useApi();
  const { lang } = useT();
  useEffect(() => {
    if (!userId || !notifications) return;
    const refresh = (token?: DevicePushToken) => {
      syncPush(api, lang, false, token).catch(() =>
        console.warn("Push registration failed"),
      );
    };
    refresh();
    const changed = notifications.addPushTokenListener(refresh);
    const resumed = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    const tapped =
      notifications.addNotificationResponseReceivedListener(openNotification);
    const last = notifications.getLastNotificationResponse();
    if (last) openNotification(last);
    return () => {
      generation++;
      changed.remove();
      resumed.remove();
      tapped.remove();
    };
  }, [api, userId, lang]);
}
