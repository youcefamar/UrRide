import { useEffect, useRef } from "react";
import MapView, { Marker, Polyline } from "react-native-maps";
import { useNightMode } from "@/lib/theme";
import type { TrackProps } from "@/lib/tracking";
import Ionicons from "@expo/vector-icons/Ionicons";
import { View } from "react-native";
export default function TrackMap({
  follow,
  track,
  car,
  destination,
  vehicle,
}: TrackProps) {
  const map = useRef<MapView>(null);
  const ready = useRef(false);
  const night = useNightMode();
  const end = track.points[track.points.length - 1];
  const fit = () =>
    map.current?.fitToCoordinates(
      follow ? [...track.points, car] : track.points,
      {
        edgePadding: { top: 34, bottom: 34, left: 35, right: 35 },
        animated: false,
      },
    );
  useEffect(() => {
    if (ready.current && follow) fit();
  }, [follow, track, car.latitude, car.longitude]);
  return (
    <MapView
      ref={map}
      style={{ flex: 1, direction: "ltr" }}
      onMapReady={() => {
        ready.current = true;
        fit();
      }}
      onLayout={() => {
        if (ready.current) fit();
      }}
      initialRegion={{ ...end, latitudeDelta: 0.035, longitudeDelta: 0.035 }}
      userInterfaceStyle={night ? "dark" : "light"}
      showsUserLocation={false}
      showsMyLocationButton={false}
      rotateEnabled={false}
    >
      <Polyline
        coordinates={track.points}
        strokeWidth={7}
        strokeColor="#ffffff"
      />
      <Polyline
        coordinates={track.points}
        strokeWidth={4}
        strokeColor="#07835C"
      />
      <Marker coordinate={end} title={destination} pinColor="#075746" />
      <Marker
        identifier="vehicle"
        coordinate={car}
        title={vehicle}
        anchor={{ x: 0.5, y: 0.5 }}
        zIndex={10}
      >
        <View
          style={{
            padding: 6,
            borderWidth: 2,
            borderColor: "white",
            borderRadius: 20,
            backgroundColor: "#102B35",
          }}
        >
          <Ionicons name="car-sport" color="white" size={21} />
        </View>
      </Marker>
    </MapView>
  );
}
