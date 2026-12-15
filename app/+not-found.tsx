import { Link, Stack } from "expo-router";
import { View } from "react-native";
import { Text } from "@/components/Text";
import { useT } from "@/lib/language";
export default function NotFoundScreen() {
  const t = useT();
  return (
    <View className="flex-1 justify-center items-center bg-white dark:bg-night-page">
      <Stack.Screen options={{ title: t.notFound }} />
      <Text className="text-xl font-JakartaBold dark:text-white">
        {t.notFound}
      </Text>
      <Link href="/" className="text-emerald-600 p-4">
        {t.home}
      </Link>
    </View>
  );
}
