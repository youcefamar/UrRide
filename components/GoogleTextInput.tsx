import { useEffect, useState, useRef } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  TextInput,
  View,
} from "react-native";
import { Text } from "./Text";
import { icons } from "@/constants";
import { GoogleInputProps } from "@/types/type";
import { useT } from "@/lib/language";
import { places, useDemo } from "@/lib/demo";
import { useApi, ApiError } from "@/lib/fetch";

type Result = { id: string; address: string };
export default function GoogleTextInput({
  icon,
  initialLocation,
  containerStyle,
  handlePress,
  onEditingChange,
}: GoogleInputProps) {
  const t = useT(),
    api = useApi();
  const demo = useDemo((s) => s.account);
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState<Result[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [selecting, setSelecting] = useState(false);
  useEffect(() => {
    onEditingChange?.(selecting || !!query.trim());
  }, [selecting, query, onEditingChange]);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setRows([]);
    setError("");
    setBusy(false);
    if (!focused || demo || query.trim().length < 2) return;
    const timer = setTimeout(async () => {
      setBusy(true);
      try {
        const result = await api("/(api)/places", {
          signal,
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ lang: t.lang, input: query }),
        });
        if (!signal.aborted) {
          setRows(result.data);
          if (!result.data.length) setError(t.noPlaces);
        }
      } catch {
        if (!signal.aborted) setError(t.searchError);
      } finally {
        if (!signal.aborted) setBusy(false);
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, focused, t, api, demo]);
  async function choose(id: string) {
    if (selecting) return;
    setSelecting(true);
    input.current?.blur();
    setFocused(false);
    setQuery("");
    try {
      const { data } = await api("/(api)/places", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lang: t.lang, id }),
      });
      handlePress(data);
    } catch (e) {
      setError(
        e instanceof ApiError && e.status === 400 ? t.outside : t.searchError,
      );
    } finally {
      setSelecting(false);
    }
  }
  const placeholder =
    initialLocation || (icon === icons.search ? t.where : t.search);
  return (
    <View
      style={{ direction: t.dir }}
      className={`rounded-2xl px-4 ${containerStyle}`}
    >
      <View className="flex-row items-center gap-3">
        <Image
          source={icon ?? icons.search}
          resizeMode="contain"
          tintColor="#8395A3"
          style={{ width: 20, height: 20 }}
        />
        {demo ? (
          <Pressable
            className="flex-1 py-4"
            onPress={() => handlePress(places[icon === icons.target ? 0 : 1])}
          >
            <Text autoDir className="dark:text-white font-JakartaSemiBold">
              {initialLocation || places[1].address}
            </Text>
          </Pressable>
        ) : (
          <TextInput
            ref={input}
            editable={!selecting}
            accessibilityLabel={placeholder}
            placeholder={placeholder}
            placeholderTextColor="#788A98"
            value={query}
            onChangeText={setQuery}
            onFocus={() => setFocused(true)}
            onBlur={() =>
              setTimeout(() => {
                if (input.current && !input.current.isFocused()) {
                  setFocused(false);
                  setQuery("");
                }
              }, 250)
            }
            style={{
              textAlign: t.rtl ? "right" : "left",
              writingDirection: "auto",
              minHeight: 56,
            }}
            className="flex-1 text-base dark:text-white"
          />
        )}
        {(busy || selecting) && <ActivityIndicator color="#07835C" />}
      </View>
      {!!error && <Text className="pb-3 text-red-600">{error}</Text>}
      {rows.map((row) => (
        <Pressable
          key={row.id}
          onPress={() => choose(row.id)}
          className="border-t border-gray-200 py-3"
        >
          <Text autoDir className="dark:text-white">
            {row.address}
          </Text>
        </Pressable>
      ))}
      {!!rows.length && (
        <Text className="pb-2 text-slate-500">Google Maps</Text>
      )}
    </View>
  );
}
