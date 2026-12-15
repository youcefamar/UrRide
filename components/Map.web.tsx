import { useLocationStore } from "@/store";
import { useT } from "@/lib/language";
import { useImperativeHandle, useState } from "react";
import type MapView from "react-native-maps";
import type { MarkerData } from "@/types/type";
import { View } from "react-native";
import { Text } from "./Text";

export default function Map({
  mapRef,
}: {
  mapRef?: React.Ref<Pick<MapView, "animateToRegion">>;
  quotes?: MarkerData[];
}) {
  const {
    userLatitude: lat,
    userLongitude: lng,
    destinationLatitude: toLat,
    destinationLongitude: toLng,
  } = useLocationStore();
  const t = useT();
  const [key, setKey] = useState(0);
  useImperativeHandle(
    mapRef,
    () => ({ animateToRegion: () => setKey((k) => k + 1) }),
    [],
  );
  if (lat == null || lng == null)
    return (
      <View className="items-center justify-center flex-1">
        <Text className="dark:text-white">{t.noMap}</Text>
      </View>
    );
  const dx = Math.max(0.009, Math.abs((toLng ?? lng) - lng) * 0.7),
    dy = Math.max(0.009, Math.abs((toLat ?? lat) - lat) * 0.7);
  const x = (lng + (toLng ?? lng)) / 2,
    y = (lat + (toLat ?? lat)) / 2;
  const params = new URLSearchParams({
    bbox: [x - dx, y - dy, x + dx, y + dy].join(","),
    layer: "mapnik",
    marker: [lat, lng].join(","),
  });
  return (
    <iframe
      key={key}
      title={t.map}
      dir="ltr"
      style={{ width: "100%", height: "100%", border: 0 }}
      src={"https://www.openstreetmap.org/export/embed.html?" + params}
    />
  );
}
