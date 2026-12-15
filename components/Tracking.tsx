import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { View, AppState, AccessibilityInfo } from "react-native";
import { useFocusEffect } from "expo-router";
import { useT } from "@/lib/language";
import { road, position, playback, clockText, speed } from "@/lib/tracking";
import type { Ride } from "@/types/type";
import { Text } from "./Text";
import TrackMap from "./TrackMap";

export default function Tracking({
  ride,
  received,
  offline,
  advance,
  paused,
}: {
  ride: Ride;
  received: number;
  offline: boolean;
  advance: (s: string) => Promise<void>;
  paused: boolean;
}) {
  const t = useT();
  const [focused, setFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      tick(Date.now());
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  const sim = ride.simulation,
    status = ride.ride_status;
  const trip = status === "inProgress",
    arrived = status === "arrived";
  const [now, tick] = useState(Date.now);
  const [foreground, setForeground] = useState(
    AppState.currentState !== "background",
  );
  const [online, setOnline] = useState(true);
  useEffect(() => {
    if (typeof window === "undefined" || !window.addEventListener) return;
    const sync = () => setOnline(navigator.onLine !== false);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
  const [reduced, setReduced] = useState(false);
  const attempted = useRef({ next: "", at: 0 });
  const track = useMemo(() => road(sim?.line), [sim?.line]);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      tick(Date.now());
      setForeground(s === "active");
    });
    void AccessibilityInfo.isReduceMotionEnabled?.()?.then(setReduced);
    const motion = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduced,
    );
    return () => {
      sub.remove();
      motion?.remove();
    };
  }, []);
  useEffect(() => {
    if (!focused || !foreground || !online || offline || !track) return;
    tick(Date.now());
    const timer = setInterval(
      () => tick(Date.now()),
      reduced || arrived ? 1000 : 100,
    );
    return () => clearInterval(timer);
  }, [focused, foreground, online, offline, track, arrived, reduced]);
  const frame =
    online && !offline && sim && track
      ? playback(
          status,
          sim.elapsed,
          sim.seconds ?? 0,
          Math.max(0, now - received),
        )
      : null;
  const next = frame?.advance;
  useEffect(() => {
    if (
      !next ||
      paused ||
      !focused ||
      !foreground ||
      (attempted.current.next === next &&
        received - attempted.current.at < 6000)
    )
      return;
    attempted.current = { next, at: received };
    void advance(next);
  }, [next, paused, focused, foreground, advance, received]);
  const vehicle = ["Renault Clio", "Dacia Logan", "Peugeot 208"][
    ride.driver_id % 3
  ];
  const plate = String(10000 + (ride.driver_id % 90000)) + " 123 16";
  return (
    <View>
      <View className="px-5 py-3 bg-emerald-50 dark:bg-night-field">
        <View className="flex-row items-center justify-between flex-wrap gap-1">
          <Text className="font-JakartaBold text-emerald-800 dark:text-emerald-300">
            {t.tracking} · {t.ltr(speed + "×")}
          </Text>
          <Text className="font-JakartaSemiBold dark:text-white">
            {t.ltr(vehicle)}
          </Text>
        </View>
        <View className="flex-row items-center justify-between mt-1 flex-wrap gap-2">
          <Text className="text-slate-600 dark:text-night-muted">
            {t.plate}
          </Text>
          <Text className="font-JakartaBold px-2 py-1 rounded-md bg-amber-200 text-slate-900">
            {t.ltr(plate)}
          </Text>
        </View>
      </View>
      {frame && track ? (
        <>
          <View style={{ height: 218, direction: "ltr" }}>
            <TrackMap
              key={trip ? "ride" : "pickup"}
              track={track}
              car={position(track, frame.fraction)}
              destination={trip ? t.to : t.from}
              vehicle={vehicle}
            />
          </View>
          <View className="px-5 py-3 border-b border-slate-200 dark:border-night-line">
            <View className="flex-row flex-wrap gap-2 items-center justify-between">
              <Text className="font-JakartaBold dark:text-white">
                {arrived ? t.atPickup : trip ? t.timeLeft : t.pickupIn}
              </Text>
              {!arrived && (
                <Text
                  style={{ fontVariant: ["tabular-nums"] }}
                  className="text-lg font-JakartaExtraBold text-emerald-800 dark:text-emerald-300"
                >
                  {t.ltr(clockText(frame.remaining))}
                </Text>
              )}
            </View>
            {trip && (
              <View className="flex-row items-center gap-3">
                <View className="flex-1 h-2 rounded-full bg-slate-200 overflow-hidden">
                  <View
                    style={{
                      width: (frame.fraction * 100 + "%") as `${number}%`,
                    }}
                    className="bg-emerald-600 h-2 rounded-full"
                  />
                </View>
                <Text className="dark:text-white">
                  {t.ltr(Math.floor(frame.fraction * 100) + "%")}
                </Text>
              </View>
            )}
          </View>
        </>
      ) : (
        <Text
          accessibilityRole="alert"
          className="px-5 py-3 font-JakartaBold dark:text-white"
        >
          {!online || offline || !track ? t.trackMissing : t.stalePosition}
        </Text>
      )}
    </View>
  );
}
