import { Text } from "@/components/Text";
import { useDemo } from "@/lib/demo";
import { Redirect, router } from "expo-router";
import { useRef, useState } from "react";
import { View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import BottomSheetScrollView from "@/components/RideScroll";
import CustomButton from "@/components/CustomButton";
import RideLayout from "@/components/RideLayout";
import { useApi, ApiError } from "@/lib/fetch";
import { hasFare } from "@/lib/map";

import { useDriverStore, useLocationStore } from "@/store";
import { useT, notify } from "@/lib/language";

export default function BookRide() {
  const t = useT();
  const demo = useDemo((s) => s.account);
  const { userAddress, destinationAddress } = useLocationStore();
  const { drivers, selectedDriver } = useDriverStore();
  const driver = drivers.find((d) => d.id === selectedDriver);
  const api = useApi();
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [expired, setExpired] = useState(false);

  if (!driver || !hasFare(driver)) return <Redirect href="/(root)/find-ride" />;

  const amount = t.price(driver.fareDzd!);
  const { quoteId, requestId, id: driverId } = driver;
  async function confirm() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      await api("/(api)/ride/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quoteId, requestId, driverId }),
      });
      router.dismissTo("/(root)/(tabs)/home");
      notify(
        demo ? t.demoBooked : t.requested,
        demo ? t.demoHint : t.instructions(amount),
      );
      return;
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) setExpired(true);
      else notify(t.failed);

      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <RideLayout quotes={drivers} title={t.review} snapPoints={["65%", "90%"]}>
      <BottomSheetScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <View className="flex-row items-center justify-between">
          <View className="flex-1 me-3">
            <Text className="text-xl font-JakartaBold dark:text-white">
              {t.isolate(driver.title)}
            </Text>
            <Text className="mt-1 text-slate-600 dark:text-night-muted">
              {t.pickup(driver.pickupMinutes!)}
            </Text>
          </View>
          <Text className="font-JakartaExtraBold text-2xl dark:text-white">
            {amount}
          </Text>
        </View>
        <View className="my-5 border-y border-gray-200 dark:border-night-line py-4">
          <Text className="font-JakartaSemiBold text-slate-500 dark:text-night-muted">
            {t.trip} · {t.distanceLabel(driver.distanceM!)} ·{" "}
            {t.duration(Math.ceil(driver.durationS! / 60))}
          </Text>
          {[userAddress, destinationAddress].map((address, i) => (
            <View key={i} className="flex-row items-center mt-3">
              <Ionicons
                name={i ? "location" : "locate"}
                size={19}
                color="#0BA762"
              />
              <Text className="flex-1 ms-2 font-JakartaMedium dark:text-white">
                {t.isolate(address ?? "")}
              </Text>
            </View>
          ))}
        </View>
        <View className="bg-emerald-50 dark:bg-night-field p-4 rounded-2xl mb-5">
          <View className="flex-row items-center">
            <Ionicons name="cash-outline" size={21} color="#0BA762" />
            <Text className="ms-2 text-base font-JakartaBold dark:text-white">
              {t.cash}
            </Text>
          </View>
          <Text className="mt-2 text-slate-700 dark:text-night-muted">
            {expired ? t.expired : t.instructions(amount)}
          </Text>
        </View>
        <CustomButton
          disabled={busy}
          title={expired ? t.refresh : busy ? t.sending : t.confirm}
          onPress={() => {
            if (expired) {
              router.dismissTo("/(root)/find-ride");
            } else void confirm();
          }}
        />
      </BottomSheetScrollView>
    </RideLayout>
  );
}
