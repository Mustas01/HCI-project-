import { useState } from "react";
import {
  Pressable,
  StyleSheet,
  type PressableProps,
  type ViewStyle,
} from "react-native";

import { AppText } from "./AppText";
import { useAccessibility } from "../app/providers/AccessibilityProvider";

type AppButtonProps = Omit<PressableProps, "children"> & {
  label: string;
  tone?: "primary" | "secondary" | "quiet";
  style?: ViewStyle;
};

export function AppButton({
  label,
  tone = "primary",
  disabled,
  style,
  ...props
}: AppButtonProps) {
  const [focused, setFocused] = useState(false);
  const { preferences, palette } = useAccessibility();
  const backgroundColor =
    tone === "primary"
      ? palette.primary
      : tone === "secondary"
        ? palette.surface
        : "transparent";
  const textColor = tone === "primary" ? palette.onPrimary : palette.text;
  return (
    <Pressable
      {...props}
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      onFocus={(event) => {
        setFocused(true);
        props.onFocus?.(event);
      }}
      onBlur={(event) => {
        setFocused(false);
        props.onBlur?.(event);
      }}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: disabled ? palette.border : backgroundColor,
          borderColor:
            focused && preferences.keyboardFocus
              ? palette.warning
              : tone === "primary"
                ? palette.primary
                : palette.border,
          opacity: pressed && !disabled ? 0.8 : 1,
        },
        style,
      ]}
    >
      <AppText
        style={[styles.label, { color: disabled ? palette.mutedText : textColor }]}
      >
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderWidth: 2,
    borderRadius: 12,
  },
  label: {
    fontWeight: "700",
  },
});
