import { useAuthAction } from "@/lib/useAuthAction";
import CustomButton from "@/components/CustomButton";
import InputField from "@/components/InputField";
import OAuth from "@/components/OAuth";
import { icons, images } from "@/constants";
import { Link } from "expo-router";
import { useState } from "react";
import { Alert, Image, ScrollView, Text, View } from "react-native";
import { useSignIn } from "@clerk/expo/legacy";

const SignIn = () => {
  const { signIn, setActive, isLoaded } = useSignIn();
  const action = useAuthAction();
  const [form, setform] = useState({
    email: "",
    password: "",
  });

  const onSignInPress = async () => {
    if (!isLoaded) {
      return;
    }

    try {
      const signInAttempt = await signIn.create({
        identifier: form.email,
        password: form.password,
      });

      if (signInAttempt.status === "complete") {
        await setActive({ session: signInAttempt.createdSessionId });
      } else {
        Alert.alert(
          "Sign In Failed",
          "Please check your credentials or complete verification.",
        );
      }
    } catch (err: any) {
      Alert.alert(
        "Error",
        err?.errors?.[0]?.longMessage || err?.message || "Failed to sign in.",
      );
    }
  };

  return (
    <ScrollView className="flex-1 bg-white dark:bg-night-page">
      <View className="flex-1 bg-white dark:bg-night-page">
        <View className="relative w-full h-[250px]">
          <Image source={images.signUpCar} className="z-0 w-full h-[250px]" />
          <Text className="text-2xl text-black font-JakartaSemiBold absolute bottom-5 left-5">
            Welcome 👋
          </Text>
        </View>
        <View className="p-5">
          <InputField
            label="Email"
            placeholder="Enter Your Email"
            icon={icons.email}
            value={form.email}
            onChangeText={(value) => setform({ ...form, email: value })}
          />
          <InputField
            label="Password"
            placeholder="Enter Your Password"
            icon={icons.lock}
            secureTextEntry={true}
            value={form.password}
            onChangeText={(value) => setform({ ...form, password: value })}
          />

          <CustomButton
            title="Sign In"
            disabled={!isLoaded || action.busy}
            onPress={() => action.run(onSignInPress)}
            className="mt-6"
          />

          <OAuth action={action} />

          <Link
            disabled={action.busy}
            href="/sign-up"
            className="text-lg text-center text-general-200 dark:text-night-muted mt-10"
          >
            <Text>Don't have an account? </Text>
            <Text className="text-primary-500 dark:text-blue-300">Sign Up</Text>
          </Link>
        </View>

        {/* Verification modal */}
      </View>
    </ScrollView>
  );
};

export default SignIn;
