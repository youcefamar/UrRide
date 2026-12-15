import { useEffect, useState, useMemo } from "react";
import { View } from "react-native";
import { Text } from "./Text";
import { useT } from "@/lib/language";
import { road } from "@/lib/tracking";
import type { Ride } from "@/types/type";
import TrackMap from "./TrackMap";

export default function LiveDriver({
  ride,
  received,
  offline,
}: {
  ride: Ride;
  received: number;
  offline: boolean;
}) {
  const t = useT();
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const live = ride.live!;
  const track = useMemo(() => road(live.line), [live.line]);
  const trip = ride.ride_status === "inProgress";
  const stale =
    live.age == null || live.age * 1000 + Math.max(0, now - received) > 30000;
  return (
    <View>
      <View className="px-5 py-3 bg-emerald-50 dark:bg-night-field gap-1">
        <Text className="font-JakartaBold text-emerald-800 dark:text-emerald-300">
          {t.driverLocation}
        </Text>
        <View className="flex-row items-center justify-between flex-wrap gap-2">
          <Text autoDir className="font-JakartaBold dark:text-white">
            {live.vehicle}
          </Text>
          <Text className="font-JakartaBold px-2 py-1 rounded-md bg-amber-200 text-slate-900">
            {t.ltr(live.plate)}
          </Text>
        </View>
      </View>
      {!offline &&
      !stale &&
      track &&
      live.latitude != null &&
      live.longitude != null ? (
        <View style={{ height: 218, direction: "ltr" }}>
          <TrackMap
            key={trip ? "passenger" : "pickup"}
            track={track}
            car={{ latitude: live.latitude, longitude: live.longitude }}
            vehicle={live.vehicle}
            destination={trip ? t.to : t.from}
            follow
          />
        </View>
      ) : (
        <Text className="px-5 pt-3 dark:text-white">
          {stale ? t.stalePosition : t.trackMissing}
        </Text>
      )}
    </View>
  );
}
