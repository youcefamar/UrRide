import { Text } from "@/components/Text";
import { useT, notify } from "@/lib/language";
import { useSSO } from "@clerk/expo";
import * as Linking from "expo-linking";
import { Image, View } from "react-native";

import CustomButton from "@/components/CustomButton";
import { icons } from "@/constants";
import type { useAuthAction } from "@/lib/useAuthAction";

const OAuth = ({ action }: { action: ReturnType<typeof useAuthAction> }) => {
  const t = useT();
  const { startSSOFlow } = useSSO();

  const handleGoogleSignIn = async () => {
    try {
      const { createdSessionId, setActive, authSessionResult } =
        await startSSOFlow({
          strategy: "oauth_google",
          redirectUrl: Linking.createURL("/"),
        });
      if (createdSessionId && setActive) {
        await setActive({ session: createdSessionId });
      } else if (authSessionResult?.type === "success") {
        notify(t.loginError);
      }
    } catch {
      notify(t.googleError);
    }
  };

  return (
    <View>
      <View className="flex flex-row justify-center items-center mt-4 gap-x-3">
        <View className="flex-1 h-[1px] bg-general-100" />
        <Text className="text-lg dark:text-white">{t.or}</Text>
        <View className="flex-1 h-[1px] bg-general-100" />
      </View>

      <CustomButton
        title={t.google}
        className="mt-5 w-full shadow-none"
        IconLeft={() => (
          <Image
            source={icons.google}
            resizeMode="contain"
            style={{ width: 22, height: 22 }}
            className="mx-2"
          />
        )}
        bgVariant="outline"
        textVariant="primary"
        disabled={action.busy}
        onPress={() => action.run(handleGoogleSignIn)}
      />
    </View>
  );
};

export default OAuth;
