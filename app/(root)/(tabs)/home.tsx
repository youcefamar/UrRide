import ReceiptLink from "@/components/ReceiptLink";
import ActiveRide from "@/components/ActiveRide";
import { isActive, watchTrips, tripLabel } from "@/lib/trip";
import { Text } from "@/components/Text";
import { places, useDemo, usePassenger } from "@/lib/demo";
import { useT, messages, useLanguage } from "@/lib/language";
import { useAuth } from "@clerk/expo";
import * as Location from "expo-location";
import { router, useFocusEffect } from "expo-router";
import { useState, useEffect, useRef, useCallback } from "react";
import Ionicons from "@expo/vector-icons/Ionicons";
import type MapView from "react-native-maps";
import { useNightMode } from "@/lib/theme";
import {
  View,
  TouchableOpacity,
  Image,
  FlatList,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import GoogleTextInput from "@/components/GoogleTextInput";
import SavedPlaces from "@/components/SavedPlaces";
import Map from "@/components/Map";
import RideCard from "@/components/RideCard";
import { icons, images } from "@/constants";
import { useApi, useFetch } from "@/lib/fetch";
import { unregisterPush } from "@/lib/push";
import { useLocationStore } from "@/store";
import { Ride } from "@/types/type";

const Home = () => {
  const t = useT();
  const user = usePassenger();
  const demo = useDemo((s) => s.account);
  const { signOut } = useAuth();
  const api = useApi();

  const {
    setUserLocation,
    setDestinationLocation,
    clearDestinationLocation,
    userLatitude,
    userLongitude,
  } = useLocationStore();
  const list = useRef<FlatList<Ride>>(null);
  const map = useRef<MapView>(null);
  const night = useNightMode();

  useFocusEffect(
    useCallback(() => {
      clearDestinationLocation();
    }, [clearDestinationLocation]),
  );

  const handleSignOut = async () => {
    if (demo) {
      useDemo.getState().select(null);
      return;
    }
    await unregisterPush(api).catch(() => console.warn("Push logout failed"));
    await signOut();
    useLocationStore.setState(useLocationStore.getInitialState());
  };

  const [locationError, setLocationError] = useState<
    "allow" | "noLocation" | null
  >(null);

  const {
    data: recentRides,
    received,
    loading,
    error,
    refetch,
  } = useFetch<Ride[]>(user?.id ? `/(api)/ride/${user.id}` : null, watchTrips);
  const active = recentRides?.find((r) => isActive(r.ride_status));
  const stage = active?.ride_status;
  useEffect(() => {
    if (
      !stage ||
      stage === "inProgress" ||
      stage === "accepted" ||
      stage === "requested"
    )
      list.current?.scrollToOffset({ offset: 0, animated: false });
  }, [stage]);
  const latest = recentRides?.[0];
  const terminal =
    latest && tripLabel(latest.ride_status, latest.cancellation_reason);

  useEffect(() => {
    if (demo) {
      setUserLocation(places[0]);
      return;
    }
    let cancelled = false;
    (async () => {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (cancelled) return;
      if (status !== "granted") {
        setLocationError("allow");
        return;
      }

      const location = await Location.getCurrentPositionAsync({});

      const address = await Location.reverseGeocodeAsync({
        latitude: location.coords?.latitude,
        longitude: location.coords?.longitude,
      }).catch(() => []);

      if (cancelled || useLocationStore.getState().userAddress) return;
      const loc = address?.[0];
      const formattedAddress = loc
        ? [loc.name, loc.city || loc.region].filter(Boolean).join(", ")
        : messages(useLanguage.getState().lang).location;

      setUserLocation({
        latitude: location.coords?.latitude,
        longitude: location.coords?.longitude,
        address: formattedAddress,
      });
    })().catch(() => {
      if (!cancelled) setLocationError("noLocation");
    });
    return () => {
      cancelled = true;
    };
  }, [setUserLocation, demo]);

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
        ref={list}
        data={recentRides?.filter((r) => r !== active).slice(0, 5)}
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
        ListEmptyComponent={() =>
          active ? null : (
            <View className="flex flex-col items-center justify-center">
              {!loading ? (
                <>
                  <Image
                    source={images.noResult}
                    style={{ width: 100, height: 100 }}
                    alt={t.empty}
                    resizeMode="contain"
                  />
                  <Text className="text-sm dark:text-white">
                    {error ? t.historyError : t.empty}
                  </Text>
                </>
              ) : (
                <ActivityIndicator size="small" color="#0BA762" />
              )}
            </View>
          )
        }
        ListHeaderComponent={
          <>
            <View className="flex flex-row items-center justify-between my-5">
              <Text className="shrink text-2xl font-JakartaExtraBold dark:text-white">
                {t.welcome}
                {user?.firstName ? " " + t.isolate(user.firstName) : ""} 👋
              </Text>
              <TouchableOpacity
                onPress={handleSignOut}
                accessibilityLabel={demo ? t.demoEnd : t.signOut}
                className="justify-center items-center w-10 h-10 rounded-full bg-white dark:bg-night-surface"
              >
                <Image
                  style={{
                    width: 18,
                    height: 18,
                    transform: [{ scaleX: t.rtl ? -1 : 1 }],
                  }}
                  source={icons.out}
                  tintColor={night ? "white" : "#18242E"}
                />
              </TouchableOpacity>
            </View>

            {demo && (
              <Text className="mb-3 text-emerald-700 dark:text-emerald-300">
                {t.demoHint}
              </Text>
            )}
            {active ? (
              <ActiveRide
                key={active.ride_id}
                ride={active}
                received={received}
                refresh={refetch}
                offline={!!error}
              />
            ) : (
              <>
                {latest && terminal && latest.ride_status === "cancelled" && (
                  <Text
                    accessibilityLiveRegion="polite"
                    className="font-JakartaBold mb-4 dark:text-white"
                  >
                    {[t.cancelled, t[terminal], t.noCash].join(" · ")}
                  </Text>
                )}
                {latest && latest.payment_status === "due" && (
                  <ReceiptLink ride={latest} summary />
                )}
                <GoogleTextInput
                  icon={icons.search}
                  containerStyle="bg-white dark:bg-night-surface border border-gray-200 dark:border-night-line"
                  handlePress={handleDestinationPress}
                />
                {!demo && user?.id && (
                  <SavedPlaces
                    key={user.id}
                    onSelect={handleDestinationPress}
                  />
                )}

                <>
                  <Text className="text-xl font-JakartaBold mt-5 mb-3 dark:text-white">
                    {t.location}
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
                      {locationError && userLatitude == null ? (
                        <View className="items-center px-6 gap-4">
                          <Text className="text-center dark:text-white">
                            {t[locationError]}
                          </Text>
                          <TouchableOpacity
                            accessibilityRole="button"
                            onPress={() => router.push("/(root)/find-ride")}
                            className="bg-emerald-700 p-3 rounded-xl"
                          >
                            <Text className="text-white text-center font-JakartaBold">
                              {t.manualPickup}
                            </Text>
                          </TouchableOpacity>
                        </View>
                      ) : (
                        <Map mapRef={map} />
                      )}
                      {!locationError &&
                        userLatitude != null &&
                        userLongitude != null && (
                          <TouchableOpacity
                            accessibilityRole="button"
                            accessibilityLabel={t.locate}
                            className="absolute top-3 end-3 w-11 h-11 rounded-full items-center justify-center bg-white dark:bg-night-surface shadow-sm"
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
              </>
            )}

            {(!active || recentRides!.length > 1) && (
              <Text className="text-xl font-JakartaBold mt-5 mb-3 dark:text-white">
                {t.recent}
              </Text>
            )}
          </>
        }
      />
    </SafeAreaView>
  );
};

export default Home;
