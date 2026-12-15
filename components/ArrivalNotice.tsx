import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import { useApi } from "@/lib/fetch";
import { notify, useT } from "@/lib/language";

// Keep arrival alerts alive across tabs without tracking the rider's position.
export default function ArrivalNotice() {
  const api = useApi(),
    t = useT(),
    seen = useRef<number | null>(null);
  useEffect(() => {
    let alive = true,
      busy = false;
    async function check() {
      if (!alive || busy || AppState.currentState === "background") return;
      busy = true;
      try {
        const { data } = await api("/(api)/messages?arrival=1");
        if (
          alive &&
          data &&
          seen.current !== data &&
          AppState.currentState === "active"
        ) {
          seen.current = data;
          notify(t.arrived, t.atPickup);
        }
      } catch {
        /* Retry when connectivity returns. */
      } finally {
        busy = false;
      }
    }
    void check();
    const timer = setInterval(check, 6000);
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") void check();
    });
    return () => {
      alive = false;
      clearInterval(timer);
      listener.remove();
    };
  }, [api, t]);
  return null;
}
