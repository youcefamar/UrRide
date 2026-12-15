import { Pressable, View } from "react-native";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Text } from "./Text";
import { useT } from "@/lib/language";
import { hasReceipt } from "@/lib/receipt";
import type { Ride } from "@/types/type";

export default function ReceiptLink({
  ride,
  summary = false,
}: {
  ride: Ride;
  summary?: boolean;
}) {
  const t = useT();
  if (!hasReceipt(ride)) return null;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() =>
        router.push({
          pathname: "/(root)/receipt",
          params: { rideId: String(ride.ride_id) },
        })
      }
      className={
        summary
          ? "mb-4 bg-amber-50 dark:bg-night-surface rounded-2xl p-4"
          : "mt-2 pt-2 border-t border-slate-100 dark:border-night-line"
      }
    >
      {summary && (
        <View
          accessibilityLiveRegion="polite"
          className="flex-row gap-2 items-center justify-between flex-wrap"
        >
          <View>
            <Text className="font-JakartaBold dark:text-white">
              {t.completed}
            </Text>
            <Text className="font-JakartaSemiBold text-amber-800 dark:text-amber-300">
              {t.cashDue}
            </Text>
          </View>
          <Text className="text-2xl font-JakartaExtraBold dark:text-white">
            {t.price(ride.fare_dzd!)}
          </Text>
        </View>
      )}
      <View className="flex-row items-center gap-2 min-h-11">
        <Ionicons name="receipt-outline" size={20} color="#099669" />
        <Text className="font-JakartaBold flex-1 text-emerald-800 dark:text-emerald-300">
          {t.viewReceipt}
        </Text>
        {!!ride.user_rating_for_driver && (
          <Text className="dark:text-white">
            {t.ltr(ride.user_rating_for_driver + "/5")} ★
          </Text>
        )}
        <Ionicons
          name={t.rtl ? "chevron-back" : "chevron-forward"}
          size={18}
          color="#099669"
        />
      </View>
    </Pressable>
  );
}
