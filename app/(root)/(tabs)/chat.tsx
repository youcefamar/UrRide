import { Text } from "@/components/Text";
import { useT } from "@/lib/language";
import { Image, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { images } from "@/constants";

const Chat = () => {
  const t = useT();
  return (
    <SafeAreaView className="flex-1 bg-white dark:bg-night-page p-5">
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        <Text className="text-2xl font-JakartaBold dark:text-white">
          {t.chat}
        </Text>
        <View className="flex-1 h-fit flex justify-center items-center">
          <Image
            source={images.message}
            alt={t.chat}
            className="w-full h-40"
            resizeMode="contain"
          />
          <Text className="text-3xl font-JakartaBold mt-3 dark:text-white">
            {t.emptyChat}
          </Text>
          <Text className="text-base mt-2 text-center px-7 dark:text-white">
            {t.chatHint}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default Chat;
