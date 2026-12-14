import CustomButton from "@/components/CustomButton";
import GoogleTextInput from "@/components/GoogleTextInput";
import RideLayout from "@/components/RideLayout";
import { icons } from "@/constants";
import { useLocationStore } from "@/store";
import { router } from "expo-router";
import { Alert, Text, View } from "react-native";

const FindRide = () => {
  const {
    userAddress,
    destinationAddress,
    setDestinationLocation,
    setUserLocation,
  } = useLocationStore();

  const handleFindNow = () => {
    if (!userAddress || !destinationAddress) {
      Alert.alert("Missing Location", "Please enter both pickup and destination locations.");
      return;
    }
    router.push("/(root)/confirm-ride");
  };

  return (
    <RideLayout title="Ride" snapPoints={["85%"]} >
      <View className="my-3">
        <Text className="text-lg font-JakartaSemiBold mb-3 dark:text-white">From</Text>
        <GoogleTextInput
          icon={icons.target}
          initialLocation={userAddress ?? undefined}
          containerStyle="bg-neutral-100 dark:bg-night-field"
          textInputBackgroundColor="#f5f5f5"
          handlePress={(location) => setUserLocation(location)}
        />
      </View>

      <View className="my-3">
        <Text className="text-lg font-JakartaSemiBold mb-3 dark:text-white">To</Text>
        <GoogleTextInput
          icon={icons.pin}
          initialLocation={destinationAddress ?? undefined}
          containerStyle="bg-neutral-100 dark:bg-night-field"
          textInputBackgroundColor="transparent"
          handlePress={(location) => setDestinationLocation(location)}
        />
      </View>

      <CustomButton
        title="Find Now"
        onPress={handleFindNow}
      />
    </RideLayout>
  );
};

export default FindRide;
