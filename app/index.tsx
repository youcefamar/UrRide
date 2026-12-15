import { Redirect } from "expo-router";
import { useAuth } from "@clerk/expo";
import { useDemo } from "@/lib/demo";
export default function Page() {
  const { isLoaded, isSignedIn } = useAuth();
  const demo = useDemo((s) => s.account);
  if (!isLoaded && !demo) return null;
  return isSignedIn || demo ? (
    <Redirect href="/(root)/(tabs)/home" />
  ) : (
    <Redirect href="/(auth)/welcome" />
  );
}
