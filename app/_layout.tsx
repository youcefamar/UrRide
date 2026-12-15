import { useDemo } from "@/lib/demo";
import { useRestoreLanguage, useT } from "@/lib/language";
import { View } from "react-native";
import "../global.css";
import "react-native-reanimated";
import { useEffect, useRef } from "react";
import { Stack, LocaleProvider, router } from "expo-router";
import { useFonts } from "expo-font";
import { tokenCache } from "@/lib/auth";
import * as SplashScreen from "expo-splash-screen";
import { ClerkProvider, useAuth } from "@clerk/expo";
import { StatusBar } from "expo-status-bar";
import { useNightMode, useRestoreTheme } from "@/lib/theme";

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY!;

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const localeReady = useRestoreLanguage();
  const themeReady = useRestoreTheme();
  const ready = themeReady && localeReady;
  const { dir } = useT();
  const night = useNightMode();
  const [loaded] = useFonts({
    "Jakarta-Bold": require("../assets/fonts/PlusJakartaSans-Bold.ttf"),
    "Jakarta-ExtraBold": require("../assets/fonts/PlusJakartaSans-ExtraBold.ttf"),
    "Jakarta-ExtraLight": require("../assets/fonts/PlusJakartaSans-ExtraLight.ttf"),
    "Jakarta-Light": require("../assets/fonts/PlusJakartaSans-Light.ttf"),
    "Jakarta-Medium": require("../assets/fonts/PlusJakartaSans-Medium.ttf"),
    "Jakarta-Regular": require("../assets/fonts/PlusJakartaSans-Regular.ttf"),
    "Jakarta-SemiBold": require("../assets/fonts/PlusJakartaSans-SemiBold.ttf"),
  });

  if (!publishableKey) {
    throw new Error(
      "Missing Publishable Key. Please set EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY in your .env",
    );
  }

  useEffect(() => {
    if (loaded && ready) {
      SplashScreen.hideAsync();
    }
  }, [loaded, ready]);

  if (!loaded || !ready) {
    return null;
  }

  return (
    <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache}>
      <StatusBar style={night ? "light" : "dark"} />
      <LocaleProvider direction={dir}>
        <View style={{ flex: 1, direction: dir }}>
          <SessionRoutes />
        </View>
      </LocaleProvider>
    </ClerkProvider>
  );
}

function SessionRoutes() {
  const { isLoaded, isSignedIn } = useAuth();
  const { dir } = useT();
  const demo = useDemo((s) => s.account);
  const active = !!demo || !!isSignedIn;
  const wasActive = useRef(active);
  useEffect(() => {
    // Navigate after the new session's protected screens have mounted.
    if (wasActive.current === active) return;
    wasActive.current = active;
    const frame = requestAnimationFrame(() =>
      router.replace(active ? "/(root)/(tabs)/home" : "/(auth)/welcome"),
    );
    return () => cancelAnimationFrame(frame);
  }, [active]);
  if (!isLoaded && !demo && process.env.EXPO_PUBLIC_PASSENGER_PREVIEW !== "1")
    return null;

  return (
    <Stack
      screenOptions={{ contentStyle: { direction: dir }, animation: "fade" }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Protected guard={!active}>
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={active}>
        <Stack.Screen name="(root)" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Screen name="+not-found" />
    </Stack>
  );
}
