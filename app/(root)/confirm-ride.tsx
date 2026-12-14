import CustomButton from "@/components/CustomButton";
import DriverCard from "@/components/DriverCard";
import RideLayout from "@/components/RideLayout";
import { useApi } from "@/lib/fetch";
import {
  calculateDriverTimes,
  generateMarkersFromData,
  hasFare,
} from "@/lib/map";
import { useDriverStore, useLocationStore } from "@/store";
import type { Driver } from "@/types/type";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Text, View } from "react-native";

export default function ConfirmRide() {
  const {
    drivers,
    selectedDriver,
    setSelectedDriver,
    setDrivers,
    clearSelectedDriver,
  } = useDriverStore();
  const {
    userLatitude,
    userLongitude,
    destinationLatitude,
    destinationLongitude,
  } = useLocationStore();
  const fetchAPI = useApi();
  const [attempt, retry] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setDrivers([]);
    clearSelectedDriver();
    setLoading(true);

    async function loadFares() {
      if (
        userLatitude == null ||
        userLongitude == null ||
        destinationLatitude == null ||
        destinationLongitude == null
      )
        return;
      const { data }: { data: Driver[] } = await fetchAPI("/(api)/driver", {
        signal,
      });
      if (signal.aborted || !data?.length) return;
      const markers = generateMarkersFromData({
        data,
        userLatitude,
        userLongitude,
      });
      const fares = await calculateDriverTimes({
        markers,
        userLatitude,
        userLongitude,
        destinationLatitude,
        destinationLongitude,
        signal,
      });
      if (!signal.aborted) setDrivers(fares.filter(hasFare));
    }

    loadFares()
      .catch(() => {
        if (!signal.aborted) setDrivers([]);
      })
      .finally(() => {
        if (!signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [
    attempt,
    userLatitude,
    userLongitude,
    destinationLatitude,
    destinationLongitude,
    fetchAPI,
    setDrivers,
    clearSelectedDriver,
  ]);

  const canBook = hasFare(
    drivers.find((driver) => driver.id === selectedDriver),
  );
  return (
    <RideLayout
      quotes={drivers}
      title="Choose a driver"
      snapPoints={["65%", "85%"]}
    >
      {loading ? (
        <View className="items-center mt-8">
          <ActivityIndicator color="#0BA762" />
          <Text className="mt-3 dark:text-white">Calculating fares…</Text>
        </View>
      ) : !drivers.length ? (
        <View className="mt-6 mx-4">
          <Text className="font-JakartaBold text-xl dark:text-white">
            No fares available
          </Text>
          <Text className="my-4 dark:text-night-muted">
            We couldn't calculate a route. Try again or change your pickup or
            destination.
          </Text>
          <CustomButton title="Try again" onPress={() => retry((n) => n + 1)} />
        </View>
      ) : (
        <FlatList
          data={drivers}
          keyExtractor={(item) => String(item.id)}
          renderItem={({ item }) => (
            <DriverCard
              selected={selectedDriver!}
              setSelected={() => setSelectedDriver(item.id)}
              item={item}
            />
          )}
          ListFooterComponent={
            <View className="mx-5 mt-10">
              <CustomButton
                disabled={!canBook}
                style={{ opacity: canBook ? 1 : 0.5 }}
                title="Select Ride"
                onPress={() => {
                  if (canBook) router.push("/(root)/book-ride");
                }}
              />
            </View>
          }
        />
      )}
    </RideLayout>
  );
}
