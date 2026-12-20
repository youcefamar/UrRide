import { router } from "expo-router";
import { useApi, useFetch } from "@/lib/fetch";
import { pushSupported, syncPush } from "@/lib/push";
import { Text } from "@/components/Text";
import LanguagePicker from "@/components/LanguagePicker";
import { formatPhone } from "@/lib/utils";
import { useDemo, usePassenger } from "@/lib/demo";
import { notify, useT } from "@/lib/language";

import Ionicons from "@expo/vector-icons/Ionicons";
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  Switch,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { setNightMode, useNightMode } from "@/lib/theme";

export default function Profile() {
  const t = useT();
  const api = useApi();
  const user = usePassenger();
  const demo = useDemo((s) => s.account);
  const { data } = useFetch<{ driver: { id: number } | null }>(
    demo ? null : "/(api)/pilot",
  );
  const night = useNightMode();
  const details = [
    [t.first, user?.firstName],
    [t.last, user?.lastName],
    [t.email, user?.primaryEmailAddress?.emailAddress],
    [t.phone, formatPhone(user?.primaryPhoneNumber?.phoneNumber)],
  ];

  return (
    <SafeAreaView className="flex-1 bg-general-500 dark:bg-night-page">
      <ScrollView
        className="px-5"
        contentContainerStyle={{ paddingBottom: 110 }}
      >
        <Text className="text-2xl font-JakartaExtraBold my-5 dark:text-white">
          {t.profile}
        </Text>
        {data?.driver && (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/(root)/pilot")}
            className="mb-4 flex-row items-center justify-center rounded-2xl bg-emerald-700 p-4 gap-3"
          >
            <Ionicons name="car-sport" color="white" size={24} />
            <Text className="font-JakartaBold text-white">{t.driverMode}</Text>
          </Pressable>
        )}
        <View className="items-center mb-7">
          <View className="rounded-full p-1 border-2 border-general-400">
            {demo ? (
              <View className="w-24 h-24 items-center justify-center">
                <Ionicons name="person" color="#099669" size={50} />
              </View>
            ) : (
              <Image
                source={{
                  uri: user?.externalAccounts[0]?.imageUrl ?? user?.imageUrl,
                }}
                className="rounded-full w-24 h-24"
              />
            )}
          </View>
          <Text
            autoDir
            className="mt-3 text-xl font-JakartaBold dark:text-white"
          >
            {user?.fullName || user?.username || t.rider}
          </Text>
        </View>

        <View className="flex-row items-center rounded-2xl bg-white dark:bg-night-surface p-4 mb-6">
          <View className="h-10 w-10 rounded-full items-center justify-center bg-emerald-50 dark:bg-night-field">
            <Ionicons
              name={night ? "moon" : "moon-outline"}
              size={21}
              color={night ? "#69E6B0" : "#087B50"}
            />
          </View>
          <Text className="flex-1 mx-3 font-JakartaSemiBold text-base dark:text-white">
            {t.night}
          </Text>
          <View
            {...(Platform.OS === "web" ? { dir: "ltr" } : {})}
            style={{
              direction: "ltr",
              transform: [{ scaleX: Platform.OS === "web" && t.rtl ? -1 : 1 }],
            }}
          >
            <Switch
              accessibilityLabel={t.night}
              trackColor={{ false: "#ABB8C4", true: "#0BA762" }}
              value={night}
              onValueChange={setNightMode}
            />
          </View>
        </View>

        {!demo && pushSupported && (
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              syncPush(api, t.lang, true).catch(() => notify(t.error, t.retry))
            }
            className="flex-row items-center rounded-2xl bg-white dark:bg-night-surface p-4 mb-6"
          >
            <View className="h-10 w-10 items-center justify-center rounded-full bg-emerald-50 dark:bg-night-field">
              <Ionicons
                name="notifications-outline"
                size={21}
                color={night ? "#69E6B0" : "#087B50"}
              />
            </View>
            <Text className="flex-1 mx-3 font-JakartaSemiBold text-base dark:text-white">
              {t.tripAlerts}
            </Text>
            <Ionicons
              name={t.rtl ? "chevron-back" : "chevron-forward"}
              size={18}
              color="#8493A2"
            />
          </Pressable>
        )}
        <View className="mb-5">
          <Text className="font-JakartaBold mb-2 dark:text-white">
            {t.language}
          </Text>
          <LanguagePicker />
        </View>
        <Text className="font-JakartaBold text-lg mb-3 dark:text-white">
          {t.details}
        </Text>
        <View className="rounded-2xl bg-white dark:bg-night-surface px-5">
          {details.map(([label, value], index) => (
            <View
              key={label}
              className={
                index === 0
                  ? "py-3"
                  : "py-3 border-t border-gray-100 dark:border-night-line"
              }
            >
              <Text className="text-sm font-JakartaMedium text-slate-500 dark:text-night-muted">
                {label}
              </Text>
              <Text
                autoDir
                selectable
                className="mt-1 text-base font-JakartaSemiBold dark:text-white"
              >
                {value
                  ? index >= 2
                    ? t.ltr(value)
                    : t.isolate(value)
                  : t.missing}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
