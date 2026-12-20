import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { ApiError, useApi, useFetch } from "@/lib/fetch";
import { useT } from "@/lib/language";
import {
  labels,
  type Label,
  type Place,
  type SavedPlace,
} from "@/lib/savedPlaces";
import { useNightMode } from "@/lib/theme";
import { useLocationStore } from "@/store";
import GoogleTextInput from "./GoogleTextInput";
import { Text } from "./Text";

const icons = {
  residence: "home-outline",
  work: "briefcase-outline",
  university: "school-outline",
} as const;
const endpoint = "/(api)/saved-places";
const link = "font-JakartaBold text-emerald-700 dark:text-emerald-300";

export function PlaceShortcuts({
  places,
  onSelect,
  onEdit,
  editing,
}: {
  places: SavedPlace[];
  onSelect: (place: Place) => void;
  onEdit?: (label: Label) => void;
  editing?: boolean;
}) {
  const t = useT();
  const night = useNightMode();
  return (
    <View className="flex-row flex-wrap gap-2 mt-2">
      {labels.map((label) => {
        const place = places.find((row) => row.label === label);
        if (!place && !onEdit) return null;
        return (
          <Pressable
            key={label}
            accessibilityRole="button"
            accessibilityLabel={[t[label], place?.address ?? t.savePlace].join(
              ", ",
            )}
            onPress={() =>
              place && !editing ? onSelect(place) : onEdit?.(label)
            }
            className="flex-row items-center gap-1.5 px-3 min-h-11 rounded-full bg-white dark:bg-night-surface border border-gray-200 dark:border-night-line"
          >
            <Ionicons
              name={icons[label]}
              size={17}
              color={night ? "#69E6B0" : "#087B50"}
            />
            <Text className="font-JakartaSemiBold text-sm dark:text-white">
              {t[label]}
            </Text>
            {(!place || editing) && (
              <Ionicons
                name={place ? "pencil" : "add"}
                size={15}
                color={night ? "#ABB8C4" : "#546473"}
              />
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

export default function SavedPlaces({
  onSelect,
}: {
  onSelect: (place: Place) => void;
}) {
  const t = useT();
  const { data, error, refetch } = useFetch<SavedPlace[]>(endpoint);
  const [editing, setEditing] = useState(false);
  const [label, setLabel] = useState<Label | null>(null);
  function close() {
    setLabel(null);
    setEditing(false);
  }
  if (error)
    return (
      <Pressable accessibilityRole="button" onPress={refetch} className="py-3">
        <Text className={link}>
          {t.placesError} {t.retry}
        </Text>
      </Pressable>
    );
  if (!data) return <ActivityIndicator className="mt-3" color="#07835C" />;
  if (label)
    return (
      <Editor
        label={label}
        existing={data.find((p) => p.label === label)}
        close={close}
        refresh={refetch}
      />
    );
  return (
    <View className="mt-4">
      <View className="flex-row items-center justify-between">
        <Text className="font-JakartaBold text-base dark:text-white">
          {t.savedPlaces}
        </Text>
        {!!data.length && (
          <Pressable
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => setEditing(!editing)}
          >
            <Text className={link}>{editing ? t.cancel : t.editPlaces}</Text>
          </Pressable>
        )}
      </View>
      <PlaceShortcuts
        places={data}
        onSelect={onSelect}
        onEdit={setLabel}
        editing={editing}
      />
    </View>
  );
}

function Editor({
  label,
  existing,
  close,
  refresh,
}: {
  label: Label;
  existing?: SavedPlace;
  close: () => void;
  refresh: () => Promise<void>;
}) {
  const t = useT();
  const api = useApi();
  const { userLatitude, userLongitude, userAddress } = useLocationStore();
  const [place, setPlace] = useState<Place>();
  const [searching, setSearching] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  function select(value: Place) {
    setPlace(value);
    setError("");
    setRemoving(false);
  }
  async function submit(remove: boolean) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await api(endpoint, {
        method: remove ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label, place }),
      });
      await refresh();
      close();
    } catch (e) {
      setError(
        e instanceof ApiError && e.code === "OUTSIDE_DZ"
          ? t.outside
          : t.savePlaceError,
      );
      setBusy(false);
    }
  }
  return (
    <View className="mt-4 p-4 gap-3 rounded-2xl bg-white dark:bg-night-surface">
      <View className="flex-row justify-between items-center">
        <Text className="font-JakartaBold text-lg dark:text-white">
          {t[label]}
        </Text>
        <Pressable
          accessibilityRole="button"
          hitSlop={8}
          disabled={busy}
          onPress={close}
        >
          <Text className={link}>{t.cancel}</Text>
        </Pressable>
      </View>
      {(place || existing) && (
        <Text autoDir className="dark:text-white">
          {place?.address ?? existing?.address}
        </Text>
      )}
      {busy ? (
        <ActivityIndicator color="#07835C" />
      ) : (
        <>
          {!removing && (
            <>
              <GoogleTextInput
                containerStyle="bg-neutral-100 dark:bg-night-field"
                handlePress={select}
                onEditingChange={setSearching}
              />
              {!searching &&
                userLatitude != null &&
                userLongitude != null &&
                !!userAddress && (
                  <Pressable
                    accessibilityRole="button"
                    className="py-2"
                    onPress={() =>
                      select({
                        latitude: userLatitude,
                        longitude: userLongitude,
                        address: userAddress,
                      })
                    }
                  >
                    <Text className={link}>{t.usePickup}</Text>
                    <Text
                      autoDir
                      numberOfLines={1}
                      className="text-sm text-slate-500 dark:text-night-muted"
                    >
                      {userAddress}
                    </Text>
                  </Pressable>
                )}
              {place && !searching && (
                <Pressable
                  accessibilityRole="button"
                  className="rounded-xl bg-emerald-700 p-3"
                  onPress={() => submit(false)}
                >
                  <Text className="text-center font-JakartaBold text-white">
                    {t.savePlace}
                  </Text>
                </Pressable>
              )}
            </>
          )}
          {!!existing && !place && !searching && (
            <Pressable
              accessibilityRole="button"
              className="py-2"
              onPress={() => (removing ? submit(true) : setRemoving(true))}
            >
              <Text className="font-JakartaBold text-red-600 dark:text-red-400">
                {removing ? t.confirmRemove : t.removePlace}
              </Text>
            </Pressable>
          )}
        </>
      )}
      {!!error && (
        <Text
          accessibilityLiveRegion="polite"
          className="text-red-600 dark:text-red-400"
        >
          {error}
        </Text>
      )}
    </View>
  );
}
