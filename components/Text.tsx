import { Text as NativeText, Platform, type TextProps } from "react-native";
import { useT } from "@/lib/language";

// Keep logical alignment independent of the device's global RTL setting.
export function Text({
  className = "",
  style,
  children,
  autoDir,
  ...props
}: TextProps & { className?: string; autoDir?: boolean }) {
  const { rtl, dir } = useT();
  const arabic =
    rtl || (typeof children === "string" && /[\u0600-\u06ff]/.test(children));
  const weight = /ExtraBold|Bold|font-bold/.test(className)
    ? "700"
    : /Medium|SemiBold/.test(className)
      ? "600"
      : undefined;
  const classes = arabic
    ? className.replace(/font-Jakarta\w*/g, "").replace(/tracking-\S+/g, "")
    : className;
  const direction = autoDir ? "auto" : dir;
  return (
    <NativeText
      {...props}
      {...(Platform.OS === "web" ? { dir: direction } : {})}
      className={classes}
      style={[
        !className.includes("text-center") && {
          textAlign: rtl ? "right" : "left",
        },
        { writingDirection: direction },
        arabic && {
          fontWeight: weight,
          letterSpacing: 0,
          lineHeight: /text-3xl/.test(classes)
            ? 44
            : /text-2xl/.test(classes)
              ? 38
              : /text-xl/.test(classes)
                ? 32
                : /text-lg/.test(classes)
                  ? 30
                  : 25,
        },
        style,
      ]}
    >
      {children}
    </NativeText>
  );
}
