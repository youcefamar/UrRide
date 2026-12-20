import { useTripNotifications } from "@/lib/push";
import ArrivalNotice from "@/components/ArrivalNotice";
import { useDemo } from "@/lib/demo";
import { useT } from "@/lib/language";
import { Stack } from "expo-router";
import { useUser } from "@clerk/expo";
import { useEffect } from "react";
import { useApi } from "@/lib/fetch";

const Layout = () => {
  const { dir } = useT();
  const fetchAPI = useApi();
  const { user } = useUser();
  const demo = useDemo((s) => s.account);
  const clerkId = demo ? undefined : user?.id;
  useTripNotifications(clerkId);
  const email = user?.primaryEmailAddress?.emailAddress;
  const name = user?.fullName || user?.username || "User";

  // The user endpoint returns the existing row on subsequent sign-ins.
  useEffect(() => {
    if (!clerkId || !email) return;
    fetchAPI("/(api)/user", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, name }),
    }).catch(() =>
      console.warn("Profile sync failed. Your Clerk session is still active."),
    );
  }, [clerkId, email, name, fetchAPI]);

  return (
    <>
      <Stack
        screenOptions={{ contentStyle: { direction: dir }, animation: "fade" }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="find-ride" options={{ headerShown: false }} />
        <Stack.Screen name="confirm-ride" options={{ headerShown: false }} />
        <Stack.Screen name="pilot" options={{ headerShown: false }} />
        <Stack.Screen name="receipt" options={{ headerShown: false }} />
        <Stack.Screen name="book-ride" options={{ headerShown: false }} />
      </Stack>
      {clerkId && <ArrivalNotice key={clerkId} />}
    </>
  );
};

export default Layout;
