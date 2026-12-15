import { Redirect } from "expo-router";
import { useAuth } from "@clerk/expo";
import { useDemo } from "@/lib/demo";
export default function Page() {
  const { isLoaded, isSignedIn } = useAuth();
  const demo = useDemo((s) => s.account);
  if (!isLoaded && !demo && process.env.EXPO_PUBLIC_PASSENGER_PREVIEW !== "1")
    return null;
  return isSignedIn || demo ? (
    <Redirect href="/(root)/(tabs)/home" />
  ) : (
    <Redirect href="/(auth)/welcome" />
  );
}
