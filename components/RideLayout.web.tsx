import { router } from "expo-router";
import { Pressable, View, useWindowDimensions } from "react-native";
import { useT } from "@/lib/language";
import { Text } from "./Text";
import Map from "./Map";
import type { MarkerData } from "@/types/type";
import Ionicons from "@expo/vector-icons/Ionicons";

export default function RideLayout({
  title,
  children,
  quotes,
}: {
  title: string;
  children: React.ReactNode;
  quotes?: MarkerData[];
  snapPoints?: string[];
}) {
  const t = useT();
  const wide = useWindowDimensions().width >= 830;
  return (
    <View
      style={{
        direction: t.dir,
        flex: 1,
        flexDirection: wide ? "row" : "column",
      }}
      className="bg-white dark:bg-night-surface"
    >
      <View
        style={{ flex: wide ? 1 : undefined, height: wide ? "100%" : "27%" }}
      >
        <Map quotes={quotes} />
      </View>
      <View
        style={{
          padding: 20,
          width: wide ? 440 : "100%",
          flex: wide ? undefined : 1,
          overflow: "scroll",
        }}
      >
        <View className="flex-row items-center gap-3 mb-5">
          <Pressable accessibilityLabel={t.back} onPress={() => router.back()}>
            <Ionicons
              name={t.rtl ? "arrow-forward" : "arrow-back"}
              size={26}
              color="#059669"
            />
          </Pressable>
          <Text className="text-xl font-JakartaBold dark:text-white">
            {title}
          </Text>
        </View>
        {children}
      </View>
    </View>
  );
}
