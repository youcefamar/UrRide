import { Text } from "@/components/Text";
import { useT, notify } from "@/lib/language";
import LanguagePicker from "@/components/LanguagePicker";
import { useAuthAction } from "@/lib/useAuthAction";
import { useState } from "react";
import OAuth from "@/components/OAuth";
import { Link } from "expo-router";
import { icons, images } from "@/constants";
import { useSignUp } from "@clerk/expo/legacy";
import InputField from "@/components/InputField";
import ReactNativeModal from "react-native-modal";
import CustomButton from "@/components/CustomButton";
import { Image, ScrollView, View } from "react-native";

const SignUp = () => {
  const t = useT();
  const { isLoaded, signUp, setActive } = useSignUp();
  const action = useAuthAction();

  const [form, setform] = useState({
    name: "",
    email: "",
    password: "",
  });

  const [verification, setVerification] = useState({
    state: "default",
    error: "",
    code: "",
  });

  const onSignUpPress = async () => {
    if (!isLoaded) {
      return;
    }

    try {
      const nameParts = form.name.trim().split(" ");
      const firstName = nameParts[0] || "";
      const lastName = nameParts.slice(1).join(" ") || "";

      await signUp.create({
        emailAddress: form.email,
        password: form.password,
        firstName,
        lastName,
      });

      await signUp.prepareEmailAddressVerification({ strategy: "email_code" });

      setVerification({
        ...verification,
        state: "pending",
      });
    } catch {
      notify(t.signupError);
    }
  };

  const onPressVerify = async () => {
    if (!isLoaded) return;

    try {
      const completeSignUp = await signUp.attemptEmailAddressVerification({
        code: verification.code,
      });

      if (completeSignUp.status === "complete") {
        await setActive({ session: completeSignUp.createdSessionId });
      } else {
        setVerification({
          ...verification,
          error: t.codeError,
          state: "pending",
        });
      }
    } catch {
      setVerification({
        ...verification,
        error: t.codeError,
        state: "pending",
      });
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
            {t.signUp}
          </Text>
        </View>
        <View className="p-5">
          <LanguagePicker />
          <InputField
            label={t.name}
            placeholder={t.name}
            icon={icons.person}
            value={form.name}
            onChangeText={(value) => setform({ ...form, name: value })}
          />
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
            title={t.signUp}
            disabled={!isLoaded || action.busy}
            onPress={() => action.run(onSignUpPress)}
            className="mt-6"
          />

          <OAuth action={action} />

          <Link
            disabled={action.busy}
            href="/sign-in"
            className="text-lg text-center text-general-200 dark:text-night-muted mt-6"
          >
            <Text className="text-center">
              {t.haveAccount}{" "}
              <Text className="text-primary-500 dark:text-blue-300">
                {t.signIn}
              </Text>
            </Text>
          </Link>
        </View>

        <ReactNativeModal
          isVisible={verification.state === "pending"}
          onBackButtonPress={() => {
            if (!action.busy)
              setVerification({ state: "default", error: "", code: "" });
          }}
        >
          <View
            style={{ direction: t.dir }}
            className="bg-white dark:bg-night-page px-7 py-9 rounded-2xl min-h-[300px]"
          >
            <Text className="text-2xl font-JakartaExtraBold mb-2 dark:text-white">
              {t.verify}
            </Text>
            <Text className="font-Jakarta mb-5 dark:text-white">
              {t.sent} {t.ltr(form.email)}
            </Text>

            <InputField
              label={t.code}
              icon={icons.lock}
              placeholder={t.code}
              value={verification.code}
              keyboardType="numeric"
              onChangeText={(code) =>
                setVerification({ ...verification, code })
              }
            />

            {verification.error && (
              <Text className="text-red-500 text-sm mt-1">
                {verification.error}
              </Text>
            )}

            <CustomButton
              title={t.verify}
              disabled={!isLoaded || action.busy}
              onPress={() => action.run(onPressVerify)}
              className="mt-5 bg-success-500"
            />
            <Text
              className="mt-5 text-center dark:text-white"
              onPress={() => {
                if (!action.busy)
                  setVerification({ state: "default", error: "", code: "" });
              }}
            >
              {t.cancel}
            </Text>
          </View>
        </ReactNativeModal>
      </View>
    </ScrollView>
  );
};

export default SignUp;
