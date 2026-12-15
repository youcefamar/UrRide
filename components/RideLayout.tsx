import { Text } from "@/components/Text";
import { useT } from "@/lib/language";
import type { MarkerData } from "@/types/type";
import { useNightMode } from "@/lib/theme";
import { icons } from "@/constants";
import { router } from "expo-router";
import { Image, TouchableOpacity, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import Map from "@/components/Map";
import BottomSheet, { BottomSheetView } from "@gorhom/bottom-sheet";
import { useRef } from "react";

const RideLayout = ({
  title,
  children,
  snapPoints,
  quotes,
}: {
  title: string;
  children: React.ReactNode;
  quotes?: MarkerData[];
  snapPoints?: string[];
}) => {
  const t = useT();
  const night = useNightMode();
  const bottomsheetRef = useRef<BottomSheet>(null);

  return (
    <GestureHandlerRootView style={{ flex: 1, direction: t.dir }}>
      <View className="flex-1 bg-white dark:bg-night-surface">
        <View className="flex-1 bg-blue-500 dark:bg-night-page">
          <View className="flex flex-row absolute z-10 top-16 items-center justify-start px-5">
            <TouchableOpacity
              accessibilityLabel={t.back}
              onPress={() => router.back()}
            >
              <View className="w-10 h-10 bg-white dark:bg-night-surface rounded-full items-center justify-center">
                <Image
                  tintColor={night ? "white" : "black"}
                  source={icons.backArrow}
                  style={{ transform: [{ scaleX: t.rtl ? -1 : 1 }] }}
                  resizeMode="contain"
                  className="w-6 h-6"
                />
              </View>
            </TouchableOpacity>
            <Text className="text-xl font-JakartaSemiBold ms-5 dark:text-white">
              {title || t.back}
            </Text>
          </View>
          <Map quotes={quotes} />
        </View>
        <BottomSheet
          backgroundStyle={{ backgroundColor: night ? "#1C2834" : "white" }}
          handleIndicatorStyle={{
            backgroundColor: night ? "#B2C1CC" : "#52616B",
          }}
          keyboardBehavior="extend"
          enableDynamicSizing={false}
          ref={bottomsheetRef}
          snapPoints={snapPoints || ["40%", "85%"]}
          index={0}
        >
          <BottomSheetView style={{ flex: 1, padding: 20, direction: t.dir }}>
            {children}
          </BottomSheetView>
        </BottomSheet>
      </View>
    </GestureHandlerRootView>
  );
};

export default RideLayout;
