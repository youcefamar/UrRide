import { useT } from "@/lib/language";
import { Stack } from "expo-router";

const Layout = () => {
  const { dir } = useT();
  return (
    <Stack
      screenOptions={{ contentStyle: { direction: dir }, animation: "fade" }}
    >
      <Stack.Screen name="welcome" options={{ headerShown: false }} />
      <Stack.Screen name="sign-up" options={{ headerShown: false }} />
      <Stack.Screen name="sign-in" options={{ headerShown: false }} />
    </Stack>
  );
};

export default Layout;
