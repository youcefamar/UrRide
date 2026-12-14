import { useAuth, useUser } from "@clerk/expo";
import * as Location from "expo-location";
import { router, useFocusEffect } from "expo-router";
import { useState, useEffect, useRef, useCallback } from "react";
import Ionicons from "@expo/vector-icons/Ionicons";
import type MapView from "react-native-maps";
import { useNightMode } from "@/lib/theme";
import {
  Text,
  View,
  TouchableOpacity,
  Image,
  FlatList,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import GoogleTextInput from "@/components/GoogleTextInput";
import Map from "@/components/Map";
import RideCard from "@/components/RideCard";
import { icons, images } from "@/constants";
import { useFetch } from "@/lib/fetch";
import { useLocationStore } from "@/store";
import { Ride } from "@/types/type";

const Home = () => {
  const { user } = useUser();
  const { signOut } = useAuth();

  const {
    setUserLocation,
    setDestinationLocation,
    clearDestinationLocation,
    userLatitude,
    userLongitude,
  } = useLocationStore();
  const map = useRef<MapView>(null);
  const night = useNightMode();

  useFocusEffect(
    useCallback(() => {
      clearDestinationLocation();
    }, [clearDestinationLocation]),
  );

  const handleSignOut = async () => {
    await signOut();
  };

  const [locationError, setLocationError] = useState("");

  const {
    data: recentRides,
    loading,
    error,
    refetch,
  } = useFetch<Ride[]>(user?.id ? `/(api)/ride/${user.id}` : null);

  useEffect(() => {
    (async () => {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setLocationError(
          "Allow location access in Settings to see your pickup point.",
        );
        return;
      }

      const location = await Location.getCurrentPositionAsync({});

      const address = await Location.reverseGeocodeAsync({
        latitude: location.coords?.latitude,
        longitude: location.coords?.longitude,
      }).catch(() => []);

      const loc = address?.[0];
      const formattedAddress = loc
        ? [loc.name, loc.city || loc.region].filter(Boolean).join(", ")
        : "Current Location";

      setUserLocation({
        latitude: location.coords?.latitude,
        longitude: location.coords?.longitude,
        address: formattedAddress,
      });
    })().catch(() =>
      setLocationError(
        "Location unavailable. Check that Location Services are on.",
      ),
    );
  }, [setUserLocation]);

  const handleDestinationPress = (location: {
    latitude: number;
    longitude: number;
    address: string;
  }) => {
    setDestinationLocation(location);

    router.push("/(root)/find-ride");
  };

  return (
    <SafeAreaView className="flex-1 bg-general-500 dark:bg-night-page">
      <FlatList
        data={recentRides?.slice(0, 5)}
        renderItem={({ item }) => <RideCard ride={item} />}
        keyExtractor={(item, index) =>
          (item as any)?.ride_id?.toString() ?? index.toString()
        }
        className="px-5"
        keyboardShouldPersistTaps="handled"
        refreshing={loading}
        onRefresh={refetch}
        contentContainerStyle={{
          paddingBottom: 100,
        }}
        ListEmptyComponent={() => (
          <View className="flex flex-col items-center justify-center">
            {!loading ? (
              <>
                <Image
                  source={images.noResult}
                  className="w-40 h-40"
                  alt="No recent rides found"
                  resizeMode="contain"
                />
                <Text className="text-sm dark:text-white">
                  {error
                    ? `Failed to load rides: ${error}`
                    : "No recent rides found"}
                </Text>
              </>
            ) : (
              <ActivityIndicator size="small" color="#0BA762" />
            )}
          </View>
        )}
        ListHeaderComponent={
          <>
            <View className="flex flex-row items-center justify-between my-5">
              <Text className="text-2xl font-JakartaExtraBold dark:text-white">
                Welcome{user?.firstName ? ", " + user.firstName : ""} 👋
              </Text>
              <TouchableOpacity
                onPress={handleSignOut}
                accessibilityLabel="Sign out"
                className="justify-center items-center w-10 h-10 rounded-full bg-white dark:bg-night-surface"
              >
                <Image
                  source={icons.out}
                  tintColor={night ? "white" : "#18242E"}
                  className="w-4 h-4"
                />
              </TouchableOpacity>
            </View>

            <GoogleTextInput
              icon={icons.search}
              containerStyle="bg-white dark:bg-night-surface border border-gray-200 dark:border-night-line"
              handlePress={handleDestinationPress}
            />

            <>
              <Text className="text-xl font-JakartaBold mt-5 mb-3 dark:text-white">
                Your current location
              </Text>
              <View
                className="rounded-[28px] p-1 bg-white dark:bg-night-surface"
                style={{
                  borderWidth: 1.5,
                  borderColor: night ? "#398575" : "#86D4B5",
                  shadowColor: "#08684D",
                  shadowOffset: { width: 0, height: 5 },
                  shadowOpacity: 0.14,
                  shadowRadius: 10,
                  elevation: 4,
                }}
              >
                <View className="h-[288px] rounded-[22px] overflow-hidden justify-center bg-emerald-50 dark:bg-night-field">
                  {locationError ? (
                    <Text className="text-center px-8 dark:text-white">
                      {locationError}
                    </Text>
                  ) : (
                    <Map mapRef={map} />
                  )}
                  {!locationError &&
                    userLatitude != null &&
                    userLongitude != null && (
                      <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel="Center map on my location"
                        className="absolute top-3 right-3 w-11 h-11 rounded-full items-center justify-center bg-white dark:bg-night-surface shadow-sm"
                        onPress={() =>
                          map.current?.animateToRegion(
                            {
                              latitude: userLatitude,
                              longitude: userLongitude,
                              latitudeDelta: 0.01,
                              longitudeDelta: 0.01,
                            },
                            350,
                          )
                        }
                      >
                        <Ionicons
                          name="locate"
                          size={23}
                          color={night ? "#69E6B0" : "#087B50"}
                        />
                      </TouchableOpacity>
                    )}
                </View>
              </View>
            </>

            <Text className="text-xl font-JakartaBold mt-5 mb-3 dark:text-white">
              Recent Rides
            </Text>
          </>
        }
      />
    </SafeAreaView>
  );
};

export default Home;
