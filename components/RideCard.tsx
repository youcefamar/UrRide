import ReceiptLink from "./ReceiptLink";
import { tripLabel, isActive } from "@/lib/trip";
import { Link } from "expo-router";
import { useDemo } from "@/lib/demo";
import { Image, View } from "react-native";
import { Text } from "./Text";
import { useT } from "@/lib/language";
import type { Ride } from "@/types/type";
import Ionicons from "@expo/vector-icons/Ionicons";

export default function RideCard({ ride }: { ride: Ride }) {
  const t = useT();
  const label = tripLabel(ride.ride_status, ride.cancellation_reason);
  const cancelled = ride.ride_status === "cancelled";
  const demo = useDemo((s) => s.account);
  const key = process.env.EXPO_PUBLIC_GEOAPIFY_API_KEY;
  return (
    <View
      style={{ direction: t.dir }}
      className="bg-white dark:bg-night-surface rounded-2xl mb-4 p-4 border border-gray-200 dark:border-night-line"
    >
      <View className="flex-row flex-wrap gap-2 justify-between items-center mb-3">
        <Text className="text-sm text-slate-600 dark:text-night-muted">
          {t.dateLabel(ride.created_at)}
        </Text>
        <Text className="font-JakartaBold text-base text-emerald-700 dark:text-emerald-300">
          {cancelled
            ? t.noCash
            : ride.fare_dzd == null
              ? t.previous
              : t.price(ride.fare_dzd)}
        </Text>
      </View>
      <View className="flex-row gap-3 items-center">
        {!!key && !demo && (
          <Image
            style={{ width: 68, height: 74, borderRadius: 12 }}
            source={{
              uri: `https://maps.geoapify.com/v1/staticmap?style=osm-bright&width=600&height=400&center=lonlat:${ride.destination_longitude},${ride.destination_latitude}&zoom=14&apiKey=${key}`,
            }}
          />
        )}
        <View className="flex-1">
          {[ride.origin_address, ride.destination_address].map((address, i) => (
            <View key={i} className="flex-row items-center gap-3 mb-2">
              <Ionicons
                name={i ? "location" : "locate"}
                size={18}
                color="#07976B"
              />
              <Text
                autoDir
                className="flex-1 font-JakartaSemiBold dark:text-white"
              >
                {address}
              </Text>
            </View>
          ))}
        </View>
      </View>
      <View className="border-t border-gray-100 dark:border-night-line mt-2 pt-3">
        <Text autoDir className="text-slate-600 dark:text-night-muted">
          {[ride.driver?.first_name, ride.driver?.last_name].join(" ")}
        </Text>
        <Text className="text-sm dark:text-white mt-1">
          {t.duration(ride.ride_time)} · {t.seats(ride.driver?.car_seats)}
        </Text>
        {label && (
          <Text className="font-JakartaBold dark:text-white mt-2">
            {cancelled ? t.cancelled + " · " : ""}
            {t[label]}
          </Text>
        )}
        {isActive(ride.ride_status) && (
          <Link href="/(root)/(tabs)/home" className="my-3">
            <Text className="text-emerald-700 dark:text-emerald-300 font-JakartaBold">
              {t.trackRide}
            </Text>
          </Link>
        )}
        {!cancelled && (
          <Text
            className={
              ride.payment_status === "due"
                ? "text-amber-800 dark:text-amber-300 font-JakartaSemiBold"
                : "text-emerald-700 dark:text-emerald-300 font-JakartaSemiBold"
            }
          >
            {ride.payment_method === "cash"
              ? ride.payment_status === "due"
                ? t.cashDue
                : t.cashPaid
              : t.previous}
          </Text>
        )}
        <ReceiptLink ride={ride} />
      </View>
    </View>
  );
}
