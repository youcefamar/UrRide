import roads from "./algiers-demo.json";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { isActive, transition } from "./trip";
import { useDriverStore, useLocationStore } from "@/store";
import { create } from "zustand";
import { useUser } from "@clerk/expo";
import type { Ride } from "@/types/type";

// Preview exports are for local QA only. Neither mode creates a Clerk session.
export const demosEnabled =
  __DEV__ || process.env.EXPO_PUBLIC_PASSENGER_PREVIEW === "1";
type Demo = "new" | "regular";
export const places = [
  {
    latitude: 36.7723,
    longitude: 3.0598,
    address: "البريد المركزي · Grande Poste, Alger",
  },
  {
    latitude: 36.748,
    longitude: 3.074,
    address: "Jardin d’Essai · الحامة، الجزائر",
  },
];
const driver = {
  id: 1,
  first_name: "Amine",
  last_name: "بن علي",
  car_seats: 4,
  rating: 4.9,
  latitude: 36.775,
  longitude: 3.057,
};
function sampleRide(): Ride {
  return {
    ride_id: 1,
    origin_address: places[0].address,
    destination_address: places[1].address,
    origin_latitude: places[0].latitude,
    origin_longitude: places[0].longitude,
    destination_latitude: places[1].latitude,
    destination_longitude: places[1].longitude,
    ride_time: 15,
    fare_dzd: 330,
    payment_method: "cash",
    payment_status: "paid",
    ride_status: "completed",
    driver_id: driver.id,
    user_email: "demo@example.invalid",
    created_at: "2026-12-01T12:30:00Z",
    driver,
  };
}
async function saveDemo(account: Demo, rides: Ride[]) {
  const key = "urride.trip." + account;
  const active = rides.find((r) => isActive(r.ride_status));
  const value = JSON.stringify(active ?? null);
  if (Platform.OS === "web") localStorage.setItem(key, value);
  else await SecureStore.setItemAsync(key, value);
  if (useDemo.getState().account === account) useDemo.setState({ rides });
}
export const useDemo = create<{
  account: Demo | null;
  rides: Ride[];
  select: (account: Demo | null) => void;
}>((set) => ({
  account: null,
  rides: [],
  select: async (account) => {
    if (!demosEnabled) return;
    useLocationStore.setState(useLocationStore.getInitialState());
    useDriverStore.setState(useDriverStore.getInitialState());
    const rides = account === "regular" ? [sampleRide()] : [];
    if (account) {
      try {
        const key = "urride.trip." + account;
        const saved =
          Platform.OS === "web"
            ? localStorage.getItem(key)
            : await SecureStore.getItemAsync(key);
        const active = saved && JSON.parse(saved);
        if (active && isActive(active.ride_status) && active.driver)
          rides.unshift(active);
      } catch {
        console.warn("Could not restore demo ride");
      }
    }
    set({ account, rides });
  },
}));
export function usePassenger() {
  const { user } = useUser();
  const account = useDemo((s) => s.account);
  if (!account) return user;
  const firstName = account === "new" ? "آدم" : "ياسمين";
  return {
    id: "demo-" + account,
    firstName,
    lastName: "Benali",
    fullName: firstName + " Benali",
    username: null,
    primaryEmailAddress: { emailAddress: account + "@example.invalid" },
    primaryPhoneNumber: { phoneNumber: "0550123456" },
    imageUrl: undefined,
    externalAccounts: [],
  };
}

export async function demoApi(path: string, options?: RequestInit) {
  let { account, rides } = useDemo.getState();
  if (!demosEnabled || !account) throw Error("Demo inactive");
  if (
    rides.some(
      (r) =>
        r.ride_status === "requested" &&
        Date.now() - Date.parse(r.created_at) >= 120000,
    )
  ) {
    rides = rides.map((r) =>
      r.ride_status === "requested"
        ? {
            ...r,
            ride_status: "cancelled",
            payment_status: "void",
            cancellation_reason: "timeout",
          }
        : r,
    );
    await saveDemo(account, rides);
  }
  if (path === "/(api)/driver") return { data: [driver] };
  if (path === "/(api)/ride/demo-" + account)
    return {
      data: rides.map((r) => {
        if (!r.demoLegStart || !isActive(r.ride_status)) return r;
        const trip = r.ride_status === "inProgress";
        return {
          ...r,
          simulation: {
            elapsed: (Date.now() - r.demoLegStart) / 1000,
            line: roads[trip ? 1 : 0],
            seconds: trip ? 900 : 240,
          },
        };
      }),
    };
  const body = JSON.parse(String(options?.body || "{}"));
  if (path === "/(api)/ride/quote")
    return {
      data: [
        {
          ...driver,
          title: driver.first_name + " " + driver.last_name,
          fareDzd: 330,
          quoteId: "demo-trip",
          requestId: "demo-" + Date.now(),
          durationS: 900,
          distanceM: 5000,
          pickupMinutes: 4,
        },
      ],
    };
  if (path === "/(api)/ride/status") {
    const ride = rides.find((r) => r.ride_id === body.rideId);
    const change = ride && transition(ride.ride_status, body, true);
    if (!ride || !change) throw Error("STATE_CONFLICT");
    const updated = {
      ...ride,
      ...change,
      demoLegStart: ["accepted", "inProgress"].includes(change.ride_status)
        ? Date.now()
        : ride.demoLegStart,
    };
    await saveDemo(
      account,
      rides.map((r) => (r === ride ? updated : r)),
    );
    return { data: updated };
  }
  if (path === "/(api)/ride/create" && body.quoteId === "demo-trip") {
    if (rides.some((r) => isActive(r.ride_status))) throw Error("ACTIVE_RIDE");
    const ride = {
      ...sampleRide(),
      ride_id: Date.now(),
      created_at: new Date().toISOString(),
      ride_status: "requested",
      payment_status: "due",
    };
    await saveDemo(account, [ride, ...rides]);
    return { data: ride };
  }
  throw Error("Unknown demo action");
}
