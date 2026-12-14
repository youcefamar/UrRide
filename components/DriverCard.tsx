import { Text, TouchableOpacity, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { rideText as en } from "@/constants/en";
import { formatDzd } from "@/lib/utils";
import type { DriverCardProps } from "@/types/type";

export default function DriverCard({
  item,
  selected,
  setSelected,
}: DriverCardProps) {
  const active = item.id === selected;
  return (
    <TouchableOpacity
      onPress={setSelected}
      accessibilityRole="radio"
      accessibilityState={{ checked: active }}
      className={`mb-2 p-3 rounded-2xl flex-row items-center border ${active ? "bg-emerald-50 border-emerald-500 dark:bg-night-field" : "border-gray-200 bg-white dark:bg-night-surface dark:border-night-line"}`}
    >
      <View className="flex-1 mr-2">
        <Text
          className="font-JakartaBold text-base dark:text-white"
          numberOfLines={1}
        >
          {item.title}
        </Text>
        <Text className="font-JakartaMedium text-sm text-slate-600 dark:text-night-muted mt-1">
          {en.pickup(item.pickupMinutes!)} · {en.seats(item.car_seats)}
        </Text>
      </View>
      <View className="items-end">
        <Text className="font-JakartaBold text-base dark:text-white">
          {formatDzd(item.fareDzd!)}
        </Text>
        <View className="flex-row items-center mt-1">
          <Ionicons name="star" color="#E7A420" size={14} />
          <Text className="ml-1 dark:text-white">
            {Number(item.rating).toFixed(1)}
          </Text>
        </View>
      </View>
      <View className="ml-2">
        <Ionicons
          size={21}
          name={active ? "checkmark-circle" : "ellipse-outline"}
          color={active ? "#089764" : "#94A3B8"}
        />
      </View>
    </TouchableOpacity>
  );
}
