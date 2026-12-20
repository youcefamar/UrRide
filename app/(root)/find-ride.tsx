import { Text } from "@/components/Text";
import { useT, notify } from "@/lib/language";
import CustomButton from "@/components/CustomButton";
import GoogleTextInput from "@/components/GoogleTextInput";
import { PlaceShortcuts } from "@/components/SavedPlaces";
import { useDemo } from "@/lib/demo";
import { useFetch } from "@/lib/fetch";
import type { SavedPlace } from "@/lib/savedPlaces";
import RideLayout from "@/components/RideLayout";
import { icons } from "@/constants";
import { useLocationStore } from "@/store";
import { router } from "expo-router";
import { useState } from "react";
import RideScroll from "@/components/RideScroll";
import { View } from "react-native";

const FindRide = () => {
  const t = useT();
  const demo = useDemo((s) => s.account);
  const { data: places } = useFetch<SavedPlace[]>(
    demo ? null : "/(api)/saved-places",
  );
  const [editingOrigin, setEditingOrigin] = useState(false);
  const [editingDestination, setEditingDestination] = useState(false);
  const {
    userAddress,
    destinationAddress,
    setDestinationLocation,
    setUserLocation,
  } = useLocationStore();

  const handleFindNow = () => {
    if (!userAddress || !destinationAddress) {
      notify(t.missingLocation);
      return;
    }
    router.push("/(root)/confirm-ride");
  };

  return (
    <RideLayout title={t.ride} snapPoints={["85%"]}>
      <RideScroll
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: 32 }}
      >
        <View className="my-3">
          <Text className="text-lg font-JakartaSemiBold mb-3 dark:text-white">
            {t.from}
          </Text>
          <GoogleTextInput
            icon={icons.target}
            onEditingChange={setEditingOrigin}
            initialLocation={userAddress ?? undefined}
            containerStyle="bg-neutral-100 dark:bg-night-field"
            textInputBackgroundColor="#f5f5f5"
            handlePress={(location) => setUserLocation(location)}
          />
          {!!places?.length && !editingOrigin && (
            <PlaceShortcuts places={places} onSelect={setUserLocation} />
          )}
        </View>

        <View className="my-3">
          <Text className="text-lg font-JakartaSemiBold mb-3 dark:text-white">
            {t.to}
          </Text>
          <GoogleTextInput
            icon={icons.pin}
            onEditingChange={setEditingDestination}
            initialLocation={destinationAddress ?? undefined}
            containerStyle="bg-neutral-100 dark:bg-night-field"
            textInputBackgroundColor="transparent"
            handlePress={(location) => setDestinationLocation(location)}
          />
          {!!places?.length && !editingDestination && (
            <PlaceShortcuts places={places} onSelect={setDestinationLocation} />
          )}
        </View>

        <CustomButton
          disabled={editingOrigin || editingDestination}
          title={t.find}
          onPress={handleFindNow}
        />
      </RideScroll>
    </RideLayout>
  );
};

export default FindRide;
