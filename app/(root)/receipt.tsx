import { useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Text } from "@/components/Text";
import { useT } from "@/lib/language";
import { useDemo, usePassenger } from "@/lib/demo";
import { useApi, useFetch, ApiError } from "@/lib/fetch";
import { hasReceipt } from "@/lib/receipt";
import { watchTrips } from "@/lib/trip";
import type { Ride } from "@/types/type";

export default function Receipt() {
  const t = useT(),
    user = usePassenger();
  const { rideId } = useLocalSearchParams<{ rideId: string }>();
  const id = Number(rideId);
  const valid = Number.isSafeInteger(id) && id > 0;
  const { data, loading, error, refetch } = useFetch<Ride[]>(
    user && valid ? `/(api)/ride/${user.id}?rideId=${id}` : null,
    watchTrips,
  );
  const ride = data?.find((r) => r.ride_id === id);
  return (
    <SafeAreaView
      style={{ direction: t.dir }}
      className="flex-1 bg-general-500 dark:bg-night-page"
    >
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 48 }}
      >
        <View style={{ width: "100%", maxWidth: 520, alignSelf: "center" }}>
          <View className="flex-row items-center gap-3 py-3">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.back}
              onPress={() =>
                router.canGoBack()
                  ? router.back()
                  : router.replace("/(root)/(tabs)/rides")
              }
              className="w-11 h-11 items-center justify-center rounded-full bg-white dark:bg-night-surface"
            >
              <Ionicons
                name={t.rtl ? "arrow-forward" : "arrow-back"}
                size={24}
                color="#07976B"
              />
            </Pressable>
            <Text className="flex-1 font-JakartaExtraBold text-2xl dark:text-white">
              {t.receipt}
            </Text>
          </View>
          {error && (
            <Pressable
              accessibilityRole="button"
              onPress={() => refetch()}
              className="p-3"
            >
              <Text className="font-JakartaBold dark:text-white">
                {t.reconnecting} {t.retry}
              </Text>
            </Pressable>
          )}
          {ride && hasReceipt(ride) ? (
            <ReceiptBody key={id} ride={ride} refresh={refetch} />
          ) : loading || (!data && valid && !error) ? (
            <ActivityIndicator color="#07976B" />
          ) : (
            <Text className="dark:text-white">{t.noReceipt}</Text>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function ReceiptBody({
  ride,
  refresh,
}: {
  ride: Ride;
  refresh: () => Promise<void>;
}) {
  const t = useT(),
    api = useApi(),
    demo = useDemo((s) => s.account);
  const submitting = useRef(false);
  const [busy, setBusy] = useState<"collect" | "rate" | null>(null);
  const [failure, setFailure] = useState<"saveFailed" | "alreadyRated" | null>(
    null,
  );
  const [choice, setChoice] = useState(0);
  const saved = ride.user_rating_for_driver;
  const simulated = !!demo || (__DEV__ && ride.simulator_enabled);
  const paid = ride.payment_status === "paid";
  async function submit(action: "collect" | "rate") {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(action);
    setFailure(null);
    try {
      await api("/(api)/ride/receipt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rideId: ride.ride_id,
          action,
          rating: action === "rate" ? choice : undefined,
        }),
      });
    } catch (e) {
      setFailure(
        e instanceof ApiError &&
          e.code === "RECEIPT_CONFLICT" &&
          action === "rate"
          ? "alreadyRated"
          : "saveFailed",
      );
    } finally {
      await refresh();
      submitting.current = false;
      setBusy(null);
    }
  }
  function button(action: "collect" | "rate", label: string) {
    const disabled = busy !== null || (action === "rate" && !choice);
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => submit(action)}
        className="mt-3 min-h-12 p-3 bg-emerald-700 rounded-xl justify-center items-center"
        style={{ opacity: disabled ? 0.55 : 1 }}
      >
        {busy === action ? (
          <ActivityIndicator color="white" />
        ) : (
          <Text className="font-JakartaBold text-white text-center">
            {label}
          </Text>
        )}
      </Pressable>
    );
  }
  return (
    <>
      <View className="rounded-3xl overflow-hidden bg-white dark:bg-night-surface">
        <View style={{ backgroundColor: "#075746" }} className="px-5 py-4">
          <View className="flex-row justify-between gap-2 items-center flex-wrap">
            <Text className="text-emerald-100 font-JakartaSemiBold">
              {t.rideTotal}
            </Text>
            <Text
              accessibilityLiveRegion="polite"
              className={
                paid
                  ? "bg-emerald-100 text-emerald-900 font-JakartaBold rounded-lg px-3 py-1"
                  : "bg-amber-100 text-amber-900 font-JakartaBold rounded-lg px-3 py-1"
              }
            >
              {paid ? t.cashPaid : t.cashDue}
            </Text>
          </View>
          <Text className="font-JakartaExtraBold text-3xl text-white my-1">
            {t.price(ride.fare_dzd!)}
          </Text>
          <Text className="text-emerald-50">
            {t.dateLabel(ride.created_at)}
            {simulated ? " · " + t.demoReceipt : ""}
          </Text>
        </View>
        <View className="p-5">
          {[ride.origin_address, ride.destination_address].map((address, i) => (
            <View key={i} className="flex-row gap-3 mb-3">
              <Ionicons
                name={i ? "location" : "locate"}
                size={20}
                color="#07976B"
              />
              <View className="flex-1">
                <Text className="text-slate-600 dark:text-night-muted text-sm">
                  {i ? t.to : t.from}
                </Text>
                <Text autoDir className="font-JakartaSemiBold dark:text-white">
                  {address}
                </Text>
              </View>
            </View>
          ))}
          <View className="border-t border-slate-200 dark:border-night-line pt-3 flex-row flex-wrap gap-2 justify-between">
            <Text className="text-slate-600 dark:text-night-muted">
              {t.driver}
            </Text>
            <Text autoDir className="font-JakartaBold dark:text-white">
              {[ride.driver.first_name, ride.driver.last_name].join(" ")}
            </Text>
          </View>
          {paid && ride.cash_collected_at && (
            <View className="mt-3">
              <Text className="text-emerald-800 dark:text-emerald-300 font-JakartaBold">
                {t.collected}
              </Text>
              <Text className="dark:text-white">
                {t.dateLabel(ride.cash_collected_at)}
              </Text>
            </View>
          )}
          {!paid && (
            <Text className="mt-3 text-amber-800 dark:text-amber-300">
              {t.instructions(t.price(ride.fare_dzd!))}
            </Text>
          )}
        </View>
      </View>
      {failure && (
        <Text
          accessibilityRole="alert"
          className="mt-3 text-red-700 dark:text-red-300"
        >
          {t[failure]}
        </Text>
      )}
      {!paid && simulated && (
        <View className="mt-4 px-1">
          <Text className="font-JakartaSemiBold text-slate-600 dark:text-night-muted">
            {t.simulator}
          </Text>
          {button("collect", t.collectCash)}
        </View>
      )}
      <View className="mt-5 bg-white dark:bg-night-surface p-4 rounded-2xl">
        <View className="flex-row gap-2 items-center justify-between">
          <Text
            accessibilityLiveRegion="polite"
            className="font-JakartaBold text-lg dark:text-white"
          >
            {saved ? t.yourRating : t.rateDriver}
          </Text>
          {!!(saved || choice) && (
            <Text className="font-JakartaBold dark:text-white">
              {t.ltr((saved || choice) + "/5")}
            </Text>
          )}
        </View>
        <View
          className="flex-row mt-2 justify-between"
          style={{ maxWidth: 320, width: "100%", alignSelf: "center" }}
        >
          {[1, 2, 3, 4, 5].map((n) => (
            <Pressable
              key={n}
              accessibilityRole="radio"
              accessibilityState={{
                checked: n === (saved || choice),
                disabled: !!saved || !!busy,
              }}
              accessibilityLabel={t.rateDriver + " " + t.ltr(n + "/5")}
              disabled={!!saved || !!busy}
              onPress={() => setChoice(n)}
              className="items-center justify-center h-12 flex-1"
            >
              <Ionicons
                name={n <= (saved || choice) ? "star" : "star-outline"}
                size={32}
                color={n <= (saved || choice) ? "#E99B13" : "#899AA7"}
              />
            </Pressable>
          ))}
        </View>
        {!saved && (
          <>
            <Text className="text-sm text-slate-600 dark:text-night-muted mt-1">
              {t.ratingHint}
            </Text>
            {button("rate", t.submitRating)}
          </>
        )}
      </View>
    </>
  );
}
