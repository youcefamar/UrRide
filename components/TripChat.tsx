import { useRef, useState, useEffect } from "react";
import { View, TextInput, Pressable, ScrollView } from "react-native";
import { useApi, useFetch } from "@/lib/fetch";
import { Text } from "./Text";
import { useT } from "@/lib/language";

type Message = { id: number; body: string; mine: boolean; created_at: string };
const poll = () => true;
export default function TripChat({ rideId }: { rideId: number }) {
  const t = useT(),
    api = useApi();
  const path = "/(api)/messages?rideId=" + rideId;
  const { data, error, refetch } = useFetch<Message[]>(path, poll);
  const [draft, setDraft] = useState(""),
    [failed, setFailed] = useState(false),
    [busy, setBusy] = useState(false);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const last = data?.at(-1)?.id;
  useEffect(() => {
    scroll.current?.scrollToEnd({ animated: false });
  }, [last]);
  async function send() {
    if (!draft.trim() || busy) return;
    setBusy(true);
    setFailed(false);
    try {
      await api(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: draft }),
      });
      setDraft("");
      await refetch();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <View
      style={{ direction: t.dir }}
      className="bg-white dark:bg-night-surface rounded-2xl p-4 my-3"
    >
      <ScrollView
        nestedScrollEnabled
        ref={scroll}
        style={{ maxHeight: 255 }}
        keyboardShouldPersistTaps="handled"
      >
        {!error && !data?.length && (
          <Text className="text-slate-500 dark:text-night-muted py-3">
            {t.emptyChat}
          </Text>
        )}
        {!error &&
          data?.map((m) => (
            <View
              key={m.id}
              style={{
                maxWidth: "90%",
                alignSelf: m.mine ? "flex-end" : "flex-start",
              }}
              className={
                m.mine
                  ? "rounded-2xl bg-emerald-700 px-3 py-2 mb-2"
                  : "rounded-2xl bg-slate-100 dark:bg-night-field px-3 py-2 mb-2"
              }
            >
              <Text
                autoDir
                selectable
                className={m.mine ? "text-white" : "dark:text-white"}
              >
                {m.body}
              </Text>
            </View>
          ))}
      </ScrollView>
      {!!error && <Text className="dark:text-white">{t.reconnecting}</Text>}
      {failed && (
        <Text className="text-red-600 dark:text-red-300">{t.sendFailed}</Text>
      )}
      <View className="flex-row gap-2 items-center mt-2">
        <TextInput
          accessibilityLabel={t.tripMessage}
          value={draft}
          maxLength={500}
          editable={!busy}
          onChangeText={setDraft}
          onSubmitEditing={send}
          style={{
            writingDirection: "auto",
            textAlign: t.rtl ? "right" : "left",
            minHeight: 48,
          }}
          placeholder={t.tripMessage}
          placeholderTextColor="#798996"
          className="rounded-xl bg-slate-100 dark:bg-night-field flex-1 dark:text-white px-3"
        />
        <Pressable
          accessibilityRole="button"
          onPress={send}
          disabled={busy || !draft.trim()}
          className="rounded-xl p-3 bg-emerald-700"
        >
          <Text className="text-white font-JakartaBold">{t.sendMessage}</Text>
        </Pressable>
      </View>
    </View>
  );
}
