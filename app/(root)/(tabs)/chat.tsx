import { Text } from "@/components/Text";
import { useT } from "@/lib/language";
import { ScrollView, KeyboardAvoidingView, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import TripChat from "@/components/TripChat";
import { usePassenger } from "@/lib/demo";
import { useFetch } from "@/lib/fetch";
import { watchTrips } from "@/lib/trip";
import type { Ride } from "@/types/type";
export default function Chat() {
  const t = useT(),
    user = usePassenger();
  const { data, error } = useFetch<Ride[]>(
    user ? "/(api)/ride/" + user.id : null,
    watchTrips,
  );
  const ride = data?.find((r) => r.live);
  return (
    <SafeAreaView className="flex-1 bg-general-500 dark:bg-night-page">
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 20, paddingBottom: 120 }}
        >
          <Text className="font-JakartaExtraBold text-2xl dark:text-white mb-3">
            {t.chat}
          </Text>
          {ride ? (
            <>
              <Text autoDir className="font-JakartaBold dark:text-white">
                {[ride.driver.first_name, ride.driver.last_name].join(" ")}
              </Text>
              <TripChat key={ride.ride_id} rideId={ride.ride_id} />
            </>
          ) : (
            <Text className="dark:text-white">
              {error ? t.reconnecting : t.chatClosed}
            </Text>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
