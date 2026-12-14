import { useUser } from "@clerk/expo";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Image, ScrollView, Switch, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { setNightMode, useNightMode } from "@/lib/theme";

export default function Profile() {
  const { user } = useUser();
  const night = useNightMode();
  const details = [
    ["First name", user?.firstName],
    ["Last name", user?.lastName],
    ["Email", user?.primaryEmailAddress?.emailAddress],
    ["Phone", user?.primaryPhoneNumber?.phoneNumber],
  ];

  return (
    <SafeAreaView className="flex-1 bg-general-500 dark:bg-night-page">
      <ScrollView
        className="px-5"
        contentContainerStyle={{ paddingBottom: 110 }}
      >
        <Text className="text-2xl font-JakartaExtraBold my-5 dark:text-white">
          My profile
        </Text>
        <View className="items-center mb-7">
          <View className="rounded-full p-1 border-2 border-general-400">
            <Image
              source={{
                uri: user?.externalAccounts[0]?.imageUrl ?? user?.imageUrl,
              }}
              className="rounded-full w-24 h-24"
            />
          </View>
          <Text className="mt-3 text-xl font-JakartaBold dark:text-white">
            {user?.fullName || user?.username || "Rider"}
          </Text>
        </View>

        <View className="flex-row items-center rounded-2xl bg-white dark:bg-night-surface p-4 mb-6">
          <View className="h-10 w-10 rounded-full items-center justify-center bg-emerald-50 dark:bg-night-field">
            <Ionicons
              name={night ? "moon" : "moon-outline"}
              size={21}
              color={night ? "#69E6B0" : "#087B50"}
            />
          </View>
          <Text className="flex-1 mx-3 font-JakartaSemiBold text-base dark:text-white">
            Night mode
          </Text>
          <Switch
            accessibilityLabel="Night mode"
            trackColor={{ false: "#ABB8C4", true: "#0BA762" }}
            value={night}
            onValueChange={setNightMode}
          />
        </View>

        <Text className="font-JakartaBold text-lg mb-3 dark:text-white">
          Personal details
        </Text>
        <View className="rounded-2xl bg-white dark:bg-night-surface px-5">
          {details.map(([label, value], index) => (
            <View
              key={label}
              className={
                index === 0
                  ? "py-3"
                  : "py-3 border-t border-gray-100 dark:border-night-line"
              }
            >
              <Text className="text-sm font-JakartaMedium text-slate-500 dark:text-night-muted">
                {label}
              </Text>
              <Text
                selectable
                className="mt-1 text-base font-JakartaSemiBold dark:text-white"
              >
                {value || "Not provided"}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
