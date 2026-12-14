import { useAuthAction } from "@/lib/useAuthAction";
import { useState } from "react";
import OAuth from "@/components/OAuth";
import { Link } from "expo-router";
import { icons, images } from "@/constants";
import { useSignUp } from "@clerk/expo/legacy";
import InputField from "@/components/InputField";
import ReactNativeModal from "react-native-modal";
import CustomButton from "@/components/CustomButton";
import { Alert, Image, ScrollView, Text, View } from "react-native";

const SignUp = () => {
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
    } catch (err: any) {
      Alert.alert(
        "Error",
        err?.errors?.[0]?.longMessage || err?.message || "Failed to sign up",
      );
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
          error: "Verification Failed",
          state: "pending",
        });
      }
    } catch (err: any) {
      setVerification({
        ...verification,
        error:
          err?.errors?.[0]?.longMessage ||
          err?.message ||
          "Verification failed",
        state: "pending",
      });
    }
  };

  return (
    <ScrollView className="flex-1 bg-white dark:bg-night-page">
      <View className="flex-1 bg-white dark:bg-night-page">
        <View className="relative w-full h-[250px]">
          <Image source={images.signUpCar} className="z-0 w-full h-[250px]" />
          <Text className="text-2xl text-black font-JakartaSemiBold absolute bottom-5 left-5">
            Create Your Account
          </Text>
        </View>
        <View className="p-5">
          <InputField
            label="Name"
            placeholder="Enter Your Name"
            icon={icons.person}
            value={form.name}
            onChangeText={(value) => setform({ ...form, name: value })}
          />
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
            title="Sign Up"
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
            <Text>Already have an account? </Text>
            <Text className="text-primary-500 dark:text-blue-300">LogIn</Text>
          </Link>
        </View>

        <ReactNativeModal
          isVisible={verification.state === "pending"}
          onBackButtonPress={() => {
            if (!action.busy)
              setVerification({ state: "default", error: "", code: "" });
          }}
        >
          <View className="bg-white dark:bg-night-page px-7 py-9 rounded-2xl min-h-[300px]">
            <Text className="text-2xl font-JakartaExtraBold mb-2 dark:text-white">
              verification
            </Text>
            <Text className="font-Jakarta mb-5 dark:text-white">
              We've sent a verification code to {form.email}
            </Text>

            <InputField
              label="code"
              icon={icons.lock}
              placeholder="12345"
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
              title="Verify Email"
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
              Cancel
            </Text>
          </View>
        </ReactNativeModal>
      </View>
    </ScrollView>
  );
};

export default SignUp;
