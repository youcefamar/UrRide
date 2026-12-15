import { useT } from "@/lib/language";
import { icons } from "@/constants";
import { useNightMode } from "@/lib/theme";
import { Tabs } from "expo-router";
import { Image, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const getTabs = (t: ReturnType<typeof useT>) => [
  { name: "home", title: t.home, icon: icons.home },
  { name: "rides", title: t.rides, icon: icons.list },
  { name: "chat", title: t.chat, icon: icons.chat },
  { name: "profile", title: t.profile, icon: icons.profile },
];

export default function Layout() {
  const t = useT();
  const tabs = getTabs(t);
  const insets = useSafeAreaInsets();
  const night = useNightMode();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { direction: t.dir },
        tabBarShowLabel: false,
        tabBarLabelPosition: "below-icon",
        tabBarIconStyle: styles.iconSlot,
        tabBarStyle: {
          ...styles.bar,
          direction: t.dir,
          backgroundColor: night ? "#243543" : "#333333",
          bottom: Math.max(insets.bottom, 16),
        },
      }}
    >
      {tabs.map(({ name, title, icon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarAccessibilityLabel: title,
            tabBarIcon: ({ focused }) => (
              <View style={[styles.circle, focused && styles.active]}>
                <Image source={icon} resizeMode="contain" style={styles.icon} />
              </View>
            ),
          }}
        />
      ))}
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: "absolute",
    marginHorizontal: 20,
    height: 68,
    borderRadius: 34,
    borderTopWidth: 0,
    // The safe area sits outside the floating bar.
    paddingBottom: 0,
    overflow: "hidden",
  },
  iconSlot: { flex: 1, width: 48 },
  circle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
  },
  active: { backgroundColor: "#0CC25F" },
  icon: { width: 26, height: 26, tintColor: "white" },
});
