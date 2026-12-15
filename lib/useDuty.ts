import { useCallback, useRef, useState } from "react";
import { AppState } from "react-native";
import * as Location from "expo-location";
import { useFocusEffect } from "expo-router";
import { useApi } from "./fetch";

export function useDuty() {
  const api = useApi();
  const [sharing, setSharing] = useState(false),
    [problem, setProblem] = useState(false);
  const running = useRef(false),
    generation = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const post = useCallback(
    (action: string, fields: object = {}) =>
      api("/(api)/pilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...fields }),
      }),
    [api],
  );
  const stop = useCallback(() => {
    if (!running.current) return;
    generation.current++;
    running.current = false;
    setSharing(false);
    clearTimeout(timer.current);
    void post("offline").catch(() => setProblem(true));
  }, [post]);
  useFocusEffect(
    useCallback(() => {
      const listener = AppState.addEventListener("change", (s) => {
        if (s === "background") stop();
      });
      return () => {
        listener.remove();
        stop();
      };
    }, [stop]),
  );
  async function start() {
    if (running.current) return;
    const id = ++generation.current;
    running.current = true;
    setSharing(true);
    setProblem(false);
    async function update(first: boolean) {
      try {
        if (
          first &&
          !(await Location.requestForegroundPermissionsAsync()).granted
        )
          throw Error();
        if (id !== generation.current) return;
        const { coords, timestamp } = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.High,
        });
        if (id !== generation.current) return;
        if (Date.now() - timestamp > 30000) throw Error();
        await post(first ? "online" : "position", {
          latitude: coords.latitude,
          longitude: coords.longitude,
        });
        if (id !== generation.current) {
          if (!running.current) await post("offline");
          return;
        }
        setProblem(false);
      } catch {
        if (id !== generation.current) return;
        setProblem(true);
        if (first) {
          stop();
          return;
        }
      }
      if (id === generation.current)
        timer.current = setTimeout(() => void update(false), 10000);
    }
    await update(true);
  }
  return { sharing, problem, start, stop, post };
}
