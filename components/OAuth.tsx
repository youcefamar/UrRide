import { useSSO } from "@clerk/expo";
import * as Linking from "expo-linking";
import { Alert, Image, Text, View } from "react-native";

import CustomButton from "@/components/CustomButton";
import { icons } from "@/constants";
import type { useAuthAction } from "@/lib/useAuthAction";

const OAuth = ({ action }: { action: ReturnType<typeof useAuthAction> }) => {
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
        Alert.alert(
          "Sign in incomplete",
          "Please complete verification to continue.",
        );
      }
    } catch (err: any) {
      Alert.alert(
        "Google sign-in failed",
        err?.errors?.[0]?.longMessage ?? err?.message,
      );
    }
  };

  return (
    <View>
      <View className="flex flex-row justify-center items-center mt-4 gap-x-3">
        <View className="flex-1 h-[1px] bg-general-100" />
        <Text className="text-lg dark:text-white">Or</Text>
        <View className="flex-1 h-[1px] bg-general-100" />
      </View>

      <CustomButton
        title="Log In with Google"
        className="mt-5 w-full shadow-none"
        IconLeft={() => (
          <Image
            source={icons.google}
            resizeMode="contain"
            className="w-5 h-5 mx-2"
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
