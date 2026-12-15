import LiveDriver from "./LiveDriver";
import { router } from "expo-router";
import Tracking from "./Tracking";
import { useState, useRef } from "react";
import { Pressable, View, ActivityIndicator } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Text } from "./Text";
import { useT } from "@/lib/language";
import { useApi } from "@/lib/fetch";
import { useDemo } from "@/lib/demo";
import { stages, canCancel, nextStage, reasons } from "@/lib/trip";
import type { Ride } from "@/types/type";

export default function ActiveRide({
  ride,
  received,
  refresh,
  offline,
}: {
  ride: Ride;
  received: number;
  refresh: () => Promise<void>;
  offline: boolean;
}) {
  const t = useT(),
    api = useApi(),
    demo = useDemo((s) => s.account);
  const [busy, setBusy] = useState(false),
    [cancel, setCancel] = useState(false),
    [failed, setFailed] = useState(false);
  const pending = useRef(false);
  const simulated = demo || (__DEV__ && ride.simulator_enabled);
  const status = ride.ride_status;
  const step = stages.findIndex((s) => s === status);
  const next = nextStage(status);
  async function change(next: string, reason?: string) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setFailed(false);
    try {
      await api("/(api)/ride/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rideId: ride.ride_id,
          expected: status,
          next,
          reason,
        }),
      });
      setCancel(false);
    } catch {
      setFailed(true);
    } finally {
      await refresh();
      pending.current = false;
      setBusy(false);
    }
  }
  if (!next) return null;
  const action = (label: string, onPress: () => void, danger = false) => (
    <Pressable
      accessibilityRole="button"
      key={label}
      disabled={busy}
      onPress={onPress}
      className="min-h-12 justify-center py-2"
    >
      <Text
        className={
          danger
            ? "text-red-700 dark:text-red-300 font-JakartaBold"
            : "text-emerald-800 dark:text-emerald-300 font-JakartaBold"
        }
      >
        {label}
      </Text>
    </Pressable>
  );
  return (
    <View
      style={{
        direction: t.dir,
        maxWidth: 640,
        width: "100%",
        alignSelf: "center",
      }}
      className="bg-white dark:bg-night-surface rounded-3xl overflow-hidden"
    >
      <View style={{ backgroundColor: "#075746" }} className="p-5">
        <View className="flex-row gap-3 items-center">
          <Ionicons
            name={
              step === 0
                ? "time-outline"
                : step === 3
                  ? "location"
                  : "car-sport"
            }
            color="#A7F3D0"
            size={28}
          />
          <Text
            accessibilityLiveRegion="polite"
            className="flex-1 font-JakartaExtraBold text-white text-2xl"
          >
            {t[stages[step]]}
          </Text>
        </View>
        <View className="flex-row gap-1 mt-4">
          {stages.slice(0, -1).map((s, i) => (
            <View
              key={s}
              className="flex-1 h-1 rounded-full"
              style={{ backgroundColor: i <= step ? "#86EFAC" : "#447F73" }}
            />
          ))}
        </View>
        {step === 0 && (
          <Text className="text-emerald-50 mt-3">{t.timeoutHint}</Text>
        )}
      </View>
      {ride.live && (
        <>
          <LiveDriver ride={ride} received={received} offline={offline} />
          <Pressable
            accessibilityRole="button"
            className="py-3"
            onPress={() => router.push("/(root)/(tabs)/chat")}
          >
            <Text className="text-center font-JakartaBold text-emerald-700 dark:text-emerald-300">
              {t.chat}
            </Text>
          </Pressable>
        </>
      )}
      {step > 0 && simulated && (
        <Tracking
          ride={ride}
          received={received}
          offline={offline}
          paused={cancel || busy}
          advance={change}
        />
      )}
      {step === 3 && !cancel && simulated && (
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={() => change(next)}
          className="mx-5 my-3 bg-emerald-700 rounded-xl items-center p-3"
        >
          <Text className="text-white font-JakartaBold text-center">
            {t.startTrip}
          </Text>
        </Pressable>
      )}
      <View className="px-5 py-3">
        <View className="flex-row items-center justify-between gap-2 mb-4">
          <View className="flex-1">
            <Text className="text-slate-500 dark:text-night-muted">
              {t.driver}
            </Text>
            <Text autoDir className="font-JakartaBold text-lg dark:text-white">
              {[ride.driver.first_name, ride.driver.last_name].join(" ")}
            </Text>
          </View>
          <View className="shrink">
            <Text className="text-slate-500 dark:text-night-muted">
              {t.cash}
            </Text>
            <Text className="font-JakartaExtraBold text-xl dark:text-white">
              {t.price(ride.fare_dzd!)}
            </Text>
          </View>
        </View>
        {[ride.origin_address, ride.destination_address].map((a, i) => (
          <View key={i} className="flex-row gap-3 items-center mb-3">
            <Ionicons
              name={i ? "location" : "locate"}
              size={18}
              color="#07976B"
            />
            <Text autoDir className="flex-1 dark:text-white font-JakartaMedium">
              {a}
            </Text>
          </View>
        ))}
        {(failed || offline) && (
          <Text
            accessibilityRole="alert"
            className="text-red-700 dark:text-red-300"
          >
            {offline ? t.reconnecting : t.updateFailed}
          </Text>
        )}
        {busy && <ActivityIndicator />}
        {cancel && canCancel(status) ? (
          <View className="border-t border-gray-200 pt-3">
            <Text className="font-JakartaBold dark:text-white">
              {t.whyCancel}
            </Text>
            {reasons.map((r) =>
              action(t[r], () => change("cancelled", r), true),
            )}
            {action(t.keepRide, () => setCancel(false))}
          </View>
        ) : (
          <>
            {canCancel(status) &&
              action(t.cancelRide, () => setCancel(true), true)}
            {step !== 3 && simulated && (
              <View className="border-t border-slate-200 pt-3">
                <Text className="text-slate-500 dark:text-night-muted">
                  {t.simulator}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  disabled={busy}
                  onPress={() => change(next)}
                  className="bg-emerald-700 rounded-xl items-center p-3 mt-2"
                >
                  <Text className="text-white font-JakartaBold text-center">
                    {t.advance + " · " + t[next]}
                  </Text>
                </Pressable>
                {step === 0 &&
                  action(t.noDriver, () => change("cancelled", "noDriver"))}
              </View>
            )}
          </>
        )}
      </View>
    </View>
  );
}
