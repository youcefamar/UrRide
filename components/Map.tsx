import { Text } from "@/components/Text";
import { useT } from "@/lib/language";
import { useDemo } from "@/lib/demo";
import { icons } from "@/constants";
import { useFetch } from "@/lib/fetch";
import { calculateRegion, generateMarkersFromData } from "@/lib/map";
import { useDriverStore, useLocationStore } from "@/store";
import { Driver, MarkerData } from "@/types/type";
import { useEffect, useState } from "react";
import { ActivityIndicator, Platform, View } from "react-native";
import { useNightMode } from "@/lib/theme";
import MapView, { Marker, PROVIDER_DEFAULT } from "react-native-maps";
import MapViewDirections from "react-native-maps-directions";

const Map = ({
  mapRef,
  quotes,
}: {
  quotes?: MarkerData[];
  mapRef?: React.Ref<MapView>;
}) => {
  const t = useT();
  const demo = useDemo((s) => s.account);
  const night = useNightMode();
  const {
    data: drivers,
    loading,
    error,
  } = useFetch<Driver[]>(quotes ? null : "/(api)/driver");
  const {
    userLongitude,
    userLatitude,
    destinationLongitude,
    destinationLatitude,
  } = useLocationStore();
  const { selectedDriver } = useDriverStore();
  const [markers, setMarkers] = useState<MarkerData[]>([]);

  const region = calculateRegion({
    userLatitude,
    userLongitude,
    destinationLatitude,
    destinationLongitude,
  });

  useEffect(() => {
    if (Array.isArray(drivers)) {
      if (userLatitude == null || userLongitude == null) return;

      const newMarkers = generateMarkersFromData({
        data: drivers,
        userLatitude,
        userLongitude,
      });

      setMarkers(newMarkers);
    }
  }, [drivers, userLatitude, userLongitude]);

  if (loading || userLatitude == null || userLongitude == null) {
    return (
      <View className="flex justify-between items-center w-full">
        <ActivityIndicator size="small" color="#0BA762" />
      </View>
    );
  }

  if (error) {
    return (
      <View className="flex justify-between items-center w-full">
        <Text className="dark:text-white">{t.noMap}</Text>
      </View>
    );
  }

  return (
    <MapView
      provider={PROVIDER_DEFAULT}
      ref={mapRef}
      style={{ width: "100%", height: "100%", direction: "ltr" }}
      tintColor={night ? "#55DEAA" : "#07835C"}
      mapType={Platform.OS === "ios" && !night ? "mutedStandard" : "standard"}
      showsMyLocationButton={false}
      initialRegion={region}
      showsUserLocation={false}
      userInterfaceStyle={night ? "dark" : "light"}
    >
      <Marker
        coordinate={{ latitude: userLatitude, longitude: userLongitude }}
        title={t.from}
        pinColor="#07835C"
      />
      {(quotes ?? markers).map((marker) => (
        <Marker
          key={marker.id}
          coordinate={{
            latitude: marker.latitude,
            longitude: marker.longitude,
          }}
          title={marker.title}
          image={
            selectedDriver === marker.id ? icons.selectedMarker : icons.marker
          }
        />
      ))}

      {destinationLatitude != null && destinationLongitude != null && (
        <>
          <Marker
            key="destination"
            coordinate={{
              latitude: destinationLatitude,
              longitude: destinationLongitude,
            }}
            title={t.to}
            image={icons.pin}
          />

          {!demo && (
            <MapViewDirections
              origin={{
                latitude: userLatitude!,
                longitude: userLongitude!,
              }}
              destination={{
                latitude: destinationLatitude,
                longitude: destinationLongitude,
              }}
              apikey={process.env.EXPO_PUBLIC_GOOGLE_API_KEY || ""}
              strokeColor="#0286ff"
              strokeWidth={3}
            />
          )}
        </>
      )}
    </MapView>
  );
};

export default Map;
