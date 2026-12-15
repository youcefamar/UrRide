import { Text } from "@/components/Text";
import { TouchableOpacity, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useT } from "@/lib/language";

import type { DriverCardProps } from "@/types/type";

export default function DriverCard({
  item,
  selected,
  setSelected,
}: DriverCardProps) {
  const t = useT();
  const active = item.id === selected;
  return (
    <TouchableOpacity
      onPress={setSelected}
      accessibilityRole="radio"
      accessibilityState={{ checked: active }}
      className={`mb-2 p-3 rounded-2xl flex-row items-center border ${active ? "bg-emerald-50 border-emerald-500 dark:bg-night-field" : "border-gray-200 bg-white dark:bg-night-surface dark:border-night-line"}`}
    >
      <View className="flex-1 me-2">
        <Text
          className="font-JakartaBold text-base dark:text-white"
          numberOfLines={1}
        >
          {t.isolate(item.title)}
        </Text>
        <Text className="font-JakartaMedium text-sm text-slate-600 dark:text-night-muted mt-1">
          {t.pickup(item.pickupMinutes!)} · {t.seats(item.car_seats)}
        </Text>
      </View>
      <View className="items-end">
        <Text className="font-JakartaBold text-base dark:text-white">
          {t.price(item.fareDzd!)}
        </Text>
        {Number(item.rating) > 0 && (
          <View className="flex-row items-center mt-1">
            <Ionicons name="star" color="#E7A420" size={14} />
            <Text className="ms-1 dark:text-white">
              {Number(item.rating).toFixed(1)}
            </Text>
          </View>
        )}
      </View>
      <View className="ms-2">
        <Ionicons
          size={21}
          name={active ? "checkmark-circle" : "ellipse-outline"}
          color={active ? "#089764" : "#94A3B8"}
        />
      </View>
    </TouchableOpacity>
  );
}
