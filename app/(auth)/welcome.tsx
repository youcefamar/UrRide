import { router } from "expo-router";
import {
  Image,
  ScrollView,
  TouchableOpacity,
  View,
  PanResponder,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useState } from "react";
import { images } from "@/constants";
import { Text } from "@/components/Text";
import LanguagePicker from "@/components/LanguagePicker";
import CustomButton from "@/components/CustomButton";
import { useT } from "@/lib/language";
import { demosEnabled, useDemo } from "@/lib/demo";

export default function Onboarding() {
  const t = useT();
  const { height } = useWindowDimensions();
  const [page, setPage] = useState(0);
  const select = useDemo((s) => s.select);
  const slides = [
    [images.signUpCar, t.slide1, t.intro1],
    [images.onboarding2, t.slide2, t.intro2],
    [images.onboarding3, t.slide3, t.intro3],
  ] as const;
  const [image, title, copy] = slides[page];
  const swipe = PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) =>
      Math.abs(g.dx) > 15 && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderRelease: (_, g) => {
      const advance = t.rtl ? g.dx : -g.dx;
      if (Math.abs(advance) > 40)
        setPage(Math.min(2, Math.max(0, page + Math.sign(advance))));
    },
  });
  return (
    <SafeAreaView
      style={{ direction: t.dir }}
      className="flex-1 bg-white dark:bg-night-page"
    >
      <ScrollView contentContainerStyle={{ flexGrow: 1, alignItems: "center" }}>
        <View
          style={{ width: "100%", maxWidth: 560, padding: 20, flexGrow: 1 }}
        >
          <LanguagePicker />
          <View className="flex-row justify-between items-center py-3">
            <Text className="font-JakartaExtraBold text-xl dark:text-white">
              UrRide
            </Text>
            <TouchableOpacity onPress={() => router.replace("/(auth)/sign-up")}>
              <Text className="font-JakartaBold text-emerald-700 dark:text-emerald-300 p-2">
                {t.skip}
              </Text>
            </TouchableOpacity>
          </View>
          <View
            {...swipe.panHandlers}
            className="items-center justify-center flex-1"
          >
            <Image
              source={image}
              resizeMode={page === 0 ? "cover" : "contain"}
              style={{
                borderRadius: 24,
                width: "100%",
                height: Math.min(height * 0.32, 310),
              }}
            />
            <Text className="text-3xl font-JakartaExtraBold text-center mt-5 dark:text-white">
              {title}
            </Text>
            <Text className="text-base text-center text-slate-600 dark:text-night-muted mt-3 px-3">
              {copy}
            </Text>
          </View>
          <View className="flex-row justify-center my-5">
            {slides.map((_, i) => (
              <View
                key={i}
                className="h-1 mx-1 rounded-full"
                style={{
                  width: i === page ? 32 : 12,
                  backgroundColor: i === page ? "#07835C" : "#CBD5E1",
                }}
              />
            ))}
          </View>
          <CustomButton
            title={page === 2 ? t.start : t.next}
            onPress={() =>
              page === 2 ? router.replace("/(auth)/sign-up") : setPage(page + 1)
            }
          />
          <TouchableOpacity
            className="items-center p-3"
            onPress={() => router.push("/(auth)/sign-in")}
          >
            <Text className="text-emerald-700 dark:text-emerald-300 font-JakartaBold">
              {t.signIn}
            </Text>
          </TouchableOpacity>
          {demosEnabled && (
            <View className="border-t border-slate-200 py-3">
              <Text className="font-JakartaBold dark:text-white">{t.demo}</Text>
              <Text className="text-sm text-slate-600 dark:text-night-muted">
                {t.demoHint}
              </Text>
              <View className="flex-row gap-2 mt-2">
                {(["new", "regular"] as const).map((id) => (
                  <TouchableOpacity
                    key={id}
                    className="flex-1 p-3 bg-emerald-50 rounded-xl justify-center"
                    onPress={() => select(id)}
                  >
                    <Text className="text-emerald-800 font-JakartaSemiBold text-center">
                      {id === "new" ? t.newRider : t.regular}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
