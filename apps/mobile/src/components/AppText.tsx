import { Text, type TextProps, type TextStyle } from "react-native";

import { useAccessibility } from "../app/providers/AccessibilityProvider";

type AppTextProps = TextProps & {
  variant?: "body" | "title" | "caption";
};

const baseSizes = {
  body: 16,
  title: 24,
  caption: 13,
} as const;

export function AppText({ style, variant = "body", ...props }: AppTextProps) {
  const { preferences, palette } = useAccessibility();
  const readingStyle: TextStyle = {
    color: palette.text,
    fontSize: baseSizes[variant] * preferences.fontScale,
    ...(preferences.dyslexiaFriendly
      ? {
          letterSpacing: 0.45,
          lineHeight: baseSizes[variant] * preferences.fontScale * 1.65,
        }
      : {}),
  };
  return (
    <Text
      {...props}
      allowFontScaling
      style={[readingStyle, style]}
    />
  );
}
