import { useState } from "react";
import { Linking, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Text } from "@/components/Text";
import TripChat from "@/components/TripChat";
import { useT } from "@/lib/language";
import { useDuty } from "@/lib/useDuty";
import { useFetch } from "@/lib/fetch";
import { isActive, tripLabel } from "@/lib/trip";
import type { Ride } from "@/types/type";

type Job = Pick<
  Ride,
  | "ride_id"
  | "ride_status"
  | "origin_address"
  | "destination_address"
  | "fare_dzd"
  | "created_at"
  | "payment_status"
  | "origin_latitude"
  | "origin_longitude"
  | "destination_latitude"
  | "destination_longitude"
  | "cancellation_reason"
>;
type Board = {
  driver: {
    first_name: string;
    last_name: string;
    vehicle: string;
    plate: string;
    online: boolean;
  } | null;
  rides: Job[];
};
const watch = (d: Board) => !!d.driver;
export default function Pilot() {
  const t = useT(),
    duty = useDuty();
  const { data, error, refetch } = useFetch<Board>("/(api)/pilot", watch);
  const driver = data?.driver;
  const [busy, setBusy] = useState(false),
    [failed, setFailed] = useState(false),
    [confirm, setConfirm] = useState<number | null>(null);
  const active = data?.rides.find((j) => isActive(j.ride_status));
  const labels: Record<string, string> = {
    requested: t.acceptRide,
    accepted: t.onWay,
    arriving: t.reached,
    arrived: t.startTrip,
    inProgress: t.finishRide,
  };
  async function act(job: Job, action: string) {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      await duty.post(action, {
        rideId: job.ride_id,
        expected: job.ride_status,
      });
      setConfirm(null);
    } catch {
      setFailed(true);
    } finally {
      await refetch();
      setBusy(false);
    }
  }
  function button(
    label: string,
    onPress: () => void,
    secondary = false,
    disabled = false,
  ) {
    return (
      <Pressable
        accessibilityRole="button"
        disabled={disabled}
        onPress={onPress}
        style={{ opacity: disabled ? 0.45 : 1 }}
        className={
          secondary
            ? "rounded-xl bg-slate-100 dark:bg-night-field px-4 py-3"
            : "rounded-xl bg-emerald-700 px-4 py-3"
        }
      >
        <Text
          className={
            secondary
              ? "font-JakartaBold text-center text-slate-800 dark:text-white"
              : "font-JakartaBold text-center text-white"
          }
        >
          {label}
        </Text>
      </Pressable>
    );
  }
  function card(j: Job) {
    const s = j.ride_status,
      matched = isActive(s) && s !== "requested",
      status = tripLabel(s, j.cancellation_reason);
    const point =
      s === "inProgress"
        ? [j.destination_latitude, j.destination_longitude]
        : [j.origin_latitude, j.origin_longitude];
    return (
      <View
        key={j.ride_id}
        className="p-4 rounded-2xl bg-white dark:bg-night-surface gap-3"
      >
        <View className="flex-row flex-wrap justify-between items-center gap-2">
          <Text className="font-JakartaBold text-emerald-700 dark:text-emerald-300">
            {s === "requested" ? t.newRequest : status ? t[status] : ""}
          </Text>
          <Text className="font-JakartaExtraBold text-xl dark:text-white">
            {t.price(j.fare_dzd!)}
          </Text>
        </View>
        <Text className="text-slate-500 dark:text-night-muted">
          {t.dateLabel(j.created_at)}
        </Text>
        <Text className="font-JakartaBold dark:text-white">{t.from}</Text>
        <Text autoDir className="dark:text-white">
          {j.origin_address}
        </Text>
        <Text className="font-JakartaBold dark:text-white">{t.to}</Text>
        <Text autoDir className="dark:text-white">
          {j.destination_address}
        </Text>
        {matched &&
          button(
            t.openMap,
            () =>
              void Linking.openURL(
                "https://www.google.com/maps/dir/?api=1&destination=" +
                  point.join(","),
              ).catch(() => setFailed(true)),
            true,
          )}
        {s &&
          isActive(s) &&
          button(
            labels[s],
            () => void act(j, "advance"),
            false,
            busy || (s === "requested" && (!driver?.online || !duty.sharing)),
          )}
        {s === "requested" &&
          button(t.decline, () => void act(j, "decline"), true, busy)}
        {matched && <TripChat rideId={j.ride_id} />}
        {s === "completed" && (
          <Text className="font-JakartaBold dark:text-white">
            {j.payment_status === "paid" ? t.cashPaid : t.cashDue}
          </Text>
        )}
        {s === "completed" &&
          j.payment_status === "due" &&
          (confirm === j.ride_id ? (
            <>
              {button(t.confirmFull, () => void act(j, "collect"), false, busy)}
              {button(t.goBack, () => setConfirm(null), true)}
            </>
          ) : (
            button(t.collectCash, () => setConfirm(j.ride_id))
          ))}
      </View>
    );
  }
  return (
    <SafeAreaView
      style={{ direction: t.dir }}
      className="flex-1 bg-slate-50 dark:bg-night-page"
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          maxWidth: 620,
          width: "100%",
          alignSelf: "center",
          padding: 18,
          gap: 14,
          paddingBottom: 60,
        }}
      >
        <View className="flex-row items-center justify-between flex-wrap gap-2">
          <Text className="font-JakartaExtraBold text-2xl dark:text-white">
            {t.driverMode}
          </Text>
          {button(
            t.goBack,
            () =>
              router.canGoBack()
                ? router.back()
                : router.replace("/(root)/(tabs)/profile"),
            true,
          )}
        </View>
        {(failed || error) && (
          <>
            <Text className="text-red-600 dark:text-red-300">
              {t.updateFailed}
            </Text>
            {button(
              t.retry,
              () => {
                setFailed(false);
                void refetch();
              },
              true,
            )}
          </>
        )}
        {data && !driver && (
          <Text className="dark:text-white">{t.unapproved}</Text>
        )}
        {driver && (
          <>
            <View className="bg-emerald-950 rounded-2xl gap-3 p-5">
              <Text autoDir className="font-JakartaBold text-white text-xl">
                {driver.first_name} {driver.last_name}
              </Text>
              <Text className="text-white">
                {driver.vehicle} {t.ltr(driver.plate)}
              </Text>
              <Text className="font-JakartaBold text-emerald-300">
                {driver.online && duty.sharing ? t.online : t.offline}
              </Text>
              <Text className="text-white">{t.shareHint}</Text>
              {duty.problem && (
                <Text className="text-amber-200">{t.gpsFailed}</Text>
              )}
              {button(
                duty.sharing ? t.goOffline : t.goOnline,
                () => {
                  if (duty.sharing) duty.stop();
                  else void duty.start().then(refetch);
                },
                duty.sharing,
              )}
            </View>
            {active
              ? card(active)
              : driver.online &&
                duty.sharing && (
                  <Text className="dark:text-white">{t.waiting}</Text>
                )}
            <Text className="font-JakartaBold text-xl dark:text-white">
              {t.driverHistory}
            </Text>
            {data.rides.filter((j) => !isActive(j.ride_status)).map(card)}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
