export type ColorFilter = "normal" | "grayscale" | "sepia";

export type AccessibilityPreferences = {
  fontScale: number;
  highContrast: boolean;
  voiceAssistance: boolean;
  dyslexiaFriendly: boolean;
  readingGuide: boolean;
  colorFilter: ColorFilter;
  reducedMotion: boolean;
  keyboardFocus: boolean;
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
  voiceAssistance: false,
  dyslexiaFriendly: false,
  readingGuide: false,
  colorFilter: "normal",
  reducedMotion: false,
  keyboardFocus: true,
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
    background: "#F5F7FA",
    surface: "#FFFFFF",
    text: "#17212B",
    mutedText: "#52616F",
    primary: "#125C72",
    onPrimary: "#FFFFFF",
    border: "#CBD5DF",
    warning: "#FFF2C6",
    warningText: "#513B00",
    success: "#D8F1E2",
  };
}
