import { Text } from "@/components/Text";
import { useT, notify } from "@/lib/language";
import LanguagePicker from "@/components/LanguagePicker";
import { useAuthAction } from "@/lib/useAuthAction";
import CustomButton from "@/components/CustomButton";
import InputField from "@/components/InputField";
import OAuth from "@/components/OAuth";
import { icons, images } from "@/constants";
import { Link } from "expo-router";
import { useState } from "react";
import { Image, ScrollView, View } from "react-native";
import { useSignIn } from "@clerk/expo/legacy";

const SignIn = () => {
  const t = useT();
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
        notify(t.loginError);
      }
    } catch {
      notify(t.loginError);
    }
  };

  return (
    <ScrollView className="flex-1 bg-white dark:bg-night-page">
      <View
        style={{ width: "100%", maxWidth: 540, alignSelf: "center" }}
        className="flex-1 bg-white dark:bg-night-page"
      >
        <View className="relative w-full h-[210px]">
          <Image
            source={images.signUpCar}
            style={{ width: "100%", height: 210 }}
            resizeMode="cover"
          />
          <Text className="text-2xl text-black font-JakartaSemiBold absolute bottom-5 start-5">
            {t.welcome} 👋
          </Text>
        </View>
        <View className="p-5">
          <LanguagePicker />
          <InputField
            label={t.email}
            keyboardType="email-address"
            autoCapitalize="none"
            placeholder={t.email}
            icon={icons.email}
            value={form.email}
            onChangeText={(value) => setform({ ...form, email: value })}
          />
          <InputField
            label={t.password}
            placeholder={t.password}
            icon={icons.lock}
            secureTextEntry={true}
            value={form.password}
            onChangeText={(value) => setform({ ...form, password: value })}
          />

          <CustomButton
            title={t.signIn}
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
            <Text className="text-center">
              {t.noAccount}{" "}
              <Text className="text-primary-500 dark:text-blue-300">
                {t.signUp}
              </Text>
            </Text>
          </Link>
        </View>

        {/* Verification modal */}
      </View>
    </ScrollView>
  );
};

export default SignIn;
