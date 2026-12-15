import { Pressable, View } from "react-native";
import { chooseLanguage, languages, Language, useT } from "@/lib/language";
import { Text } from "@/components/Text";

export default function LanguagePicker() {
  const t = useT();
  return (
    <View
      accessibilityLabel={t.language}
      style={{ direction: t.dir }}
      className="w-full flex-row p-1 rounded-2xl bg-slate-100 dark:bg-night-field"
    >
      {(Object.keys(languages) as Language[]).map((lang) => {
        const selected = lang === t.lang;
        return (
          <Pressable
            key={lang}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            onPress={() => chooseLanguage(lang)}
            className={`flex-1 min-h-[44px] justify-center items-center rounded-xl ${selected ? "bg-emerald-700" : ""}`}
          >
            <Text
              className={`font-JakartaSemiBold text-sm ${selected ? "text-white" : "text-slate-700 dark:text-white"}`}
            >
              {languages[lang]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
