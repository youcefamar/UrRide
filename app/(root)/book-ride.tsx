import { Redirect, router } from "expo-router";
import { useRef, useState } from "react";
import { Alert, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { BottomSheetScrollView } from "@gorhom/bottom-sheet";
import CustomButton from "@/components/CustomButton";
import RideLayout from "@/components/RideLayout";
import { useApi, ApiError } from "@/lib/fetch";
import { hasFare } from "@/lib/map";
import { formatTime, formatDzd } from "@/lib/utils";
import { useDriverStore, useLocationStore } from "@/store";
import { rideText as en } from "@/constants/en";

export default function BookRide() {
  const { userAddress, destinationAddress } = useLocationStore();
  const { drivers, selectedDriver } = useDriverStore();
  const driver = drivers.find((d) => d.id === selectedDriver);
  const api = useApi();
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [expired, setExpired] = useState(false);

  if (!driver || !hasFare(driver)) return <Redirect href="/(root)/find-ride" />;

  const amount = formatDzd(driver.fareDzd!);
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
      Alert.alert(en.requested, en.instructions(amount));
      return;
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) setExpired(true);
      else Alert.alert(en.failed);

      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <RideLayout quotes={drivers} title={en.review} snapPoints={["65%", "90%"]}>
      <BottomSheetScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <View className="flex-row items-center justify-between">
          <View className="flex-1 mr-3">
            <Text className="text-xl font-JakartaBold dark:text-white">
              {driver.title}
            </Text>
            <Text className="mt-1 text-slate-600 dark:text-night-muted">
              {en.pickup(driver.pickupMinutes!)}
            </Text>
          </View>
          <Text className="font-JakartaExtraBold text-2xl dark:text-white">
            {amount}
          </Text>
        </View>
        <View className="my-5 border-y border-gray-200 dark:border-night-line py-4">
          <Text className="font-JakartaSemiBold text-slate-500 dark:text-night-muted">
            {en.trip} · {(driver.distanceM! / 1000).toFixed(1)} km ·{" "}
            {formatTime(Math.ceil(driver.durationS! / 60))}
          </Text>
          {[userAddress, destinationAddress].map((address, i) => (
            <View key={i} className="flex-row items-center mt-3">
              <Ionicons
                name={i ? "location" : "locate"}
                size={19}
                color="#0BA762"
              />
              <Text className="flex-1 ml-2 font-JakartaMedium dark:text-white">
                {address}
              </Text>
            </View>
          ))}
        </View>
        <View className="bg-emerald-50 dark:bg-night-field p-4 rounded-2xl mb-5">
          <View className="flex-row items-center">
            <Ionicons name="cash-outline" size={21} color="#0BA762" />
            <Text className="ml-2 text-base font-JakartaBold dark:text-white">
              {en.cash}
            </Text>
          </View>
          <Text className="mt-2 text-slate-700 dark:text-night-muted">
            {expired ? en.expired : en.instructions(amount)}
          </Text>
        </View>
        <CustomButton
          disabled={busy}
          title={expired ? en.refresh : busy ? en.sending : en.confirm}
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
