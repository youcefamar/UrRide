import { Stack } from "expo-router";
import { useUser } from "@clerk/expo";
import { useEffect } from "react";
import { useApi } from "@/lib/fetch";

const Layout = () => {
  const fetchAPI = useApi();
  const { user } = useUser();
  const clerkId = user?.id;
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
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="find-ride" options={{ headerShown: false }} />
      <Stack.Screen name="confirm-ride" options={{ headerShown: false }} />
      <Stack.Screen name="book-ride" options={{ headerShown: false }} />
    </Stack>
  );
};

export default Layout;
