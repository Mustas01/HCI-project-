import { colors } from "./tokens";

export type ColorFilter = "normal" | "grayscale" | "sepia";

export type AccessibilityPreferences = {
  fontScale: number;
  highContrast: boolean;
  darkMode: boolean;
  voiceAssistance: boolean;
  dyslexiaFriendly: boolean;
  readingGuide: boolean;
  colorFilter: ColorFilter;
  reducedMotion: boolean;
  keyboardFocus: boolean;
  speechRate: number;
};

export type AppPalette = {
  background: string;
  surface: string;
  text: string;
  mutedText: string;
  primary: string;
  onPrimary: string;
  border: string;
  warning: string;
  warningText: string;
  success: string;
};

export const defaultAccessibilityPreferences: AccessibilityPreferences = {
  fontScale: 1,
  highContrast: false,
  darkMode: false,
  voiceAssistance: false,
  dyslexiaFriendly: false,
  readingGuide: false,
  colorFilter: "normal",
  reducedMotion: false,
  keyboardFocus: true,
  speechRate: 1,
};

export function paletteFor(
  preferences: AccessibilityPreferences,
): AppPalette {
  if (preferences.highContrast) {
    return {
      background: "#000000",
      surface: "#111111",
      text: "#FFFFFF",
      mutedText: "#E5E5E5",
      primary: "#FFFF00",
      onPrimary: "#000000",
      border: "#FFFFFF",
      warning: "#FFFF00",
      warningText: "#000000",
      success: "#7CFF8A",
    };
  }
  if (preferences.darkMode) {
    return {
      background: colors.dark.appBackground,
      surface: colors.dark.surface,
      text: colors.dark.ink,
      mutedText: colors.dark.secondary,
      primary: colors.dark.brandBlue,
      onPrimary: colors.dark.appBackground,
      border: colors.dark.line,
      warning: colors.dark.warningSurface,
      warningText: colors.dark.warningText,
      success: colors.dark.success,
    };
  }
  if (preferences.colorFilter === "grayscale") {
    return {
      background: "#F2F2F2",
      surface: "#FFFFFF",
      text: "#111111",
      mutedText: "#454545",
      primary: "#333333",
      onPrimary: "#FFFFFF",
      border: "#777777",
      warning: "#D8D8D8",
      warningText: "#111111",
      success: "#C9C9C9",
    };
  }
  if (preferences.colorFilter === "sepia") {
    return {
      background: "#F4ECD8",
      surface: "#FFF9EC",
      text: "#2E2418",
      mutedText: "#5B4A35",
      primary: "#75502B",
      onPrimary: "#FFFFFF",
      border: "#BBA987",
      warning: "#E8D5A9",
      warningText: "#2E2418",
      success: "#D7E1BE",
    };
  }
  return {
    background: colors.light.appBackground,
    surface: colors.light.surface,
    text: colors.light.ink,
    mutedText: colors.light.secondary,
    primary: colors.light.brandBlue,
    onPrimary: colors.light.surface,
    border: colors.light.line,
    warning: colors.light.warningSurface,
    warningText: colors.light.warningText,
    success: "#DCEFE5",
  };
}
