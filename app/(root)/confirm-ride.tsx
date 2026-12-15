import { Text } from "@/components/Text";
import CustomButton from "@/components/CustomButton";
import DriverCard from "@/components/DriverCard";
import RideLayout from "@/components/RideLayout";
import { useApi, ApiError } from "@/lib/fetch";
import { hasFare } from "@/lib/map";
import { useT } from "@/lib/language";
import { useDriverStore, useLocationStore } from "@/store";
import type { MarkerData } from "@/types/type";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, View } from "react-native";

export default function ConfirmRide() {
  const t = useT();
  const {
    drivers,
    selectedDriver,
    setSelectedDriver,
    setDrivers,
    clearSelectedDriver,
  } = useDriverStore();
  const {
    userAddress,
    destinationAddress,
    userLatitude,
    userLongitude,
    destinationLatitude,
    destinationLongitude,
  } = useLocationStore();
  const fetchAPI = useApi();
  const [none, setNone] = useState(false);
  const [outside, setOutside] = useState(false);
  const [attempt, retry] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setDrivers([]);
    clearSelectedDriver();
    setLoading(true);
    setOutside(false);
    setNone(false);

    async function loadFares() {
      if (
        userLatitude == null ||
        userLongitude == null ||
        destinationLatitude == null ||
        destinationLongitude == null
      )
        return;
      const { data }: { data: MarkerData[] } = await fetchAPI(
        "/(api)/ride/quote",
        {
          signal,
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            pickup: {
              address: userAddress,
              latitude: userLatitude,
              longitude: userLongitude,
            },
            destination: {
              address: destinationAddress,
              latitude: destinationLatitude,
              longitude: destinationLongitude,
            },
          }),
        },
      );
      if (!signal.aborted) setDrivers(data.filter(hasFare));
    }

    loadFares()
      .catch((error) => {
        if (!signal.aborted)
          setOutside(error instanceof ApiError && error.status === 400);
        if (!signal.aborted) {
          setNone(error instanceof ApiError && error.status === 404);
          setDrivers([]);
        }
      })
      .finally(() => {
        if (!signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [
    attempt,
    userAddress,
    destinationAddress,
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
    <RideLayout quotes={drivers} title={t.choose} snapPoints={["65%", "85%"]}>
      {loading ? (
        <View className="items-center mt-8">
          <ActivityIndicator color="#0BA762" />
          <Text className="mt-3 dark:text-white">{t.loading}</Text>
        </View>
      ) : !drivers.length ? (
        <View className="mt-6 mx-4">
          <Text className="font-JakartaBold text-xl dark:text-white">
            {none ? t.noDriver : t.unavailable}
          </Text>
          <Text className="my-4 dark:text-night-muted">
            {none ? t.tryLater : outside ? t.outside : t.retryHint}
          </Text>
          <CustomButton title={t.retry} onPress={() => retry((n) => n + 1)} />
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
                title={t.review}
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
