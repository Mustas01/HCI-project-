import { useEffect, type PropsWithChildren } from "react";
import {
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewProps,
  type ViewStyle,
} from "react-native";

import { AppText } from "./AppText";
import { useAccessibility } from "../app/providers/AccessibilityProvider";

type ScreenProps = PropsWithChildren<{
  title: string;
  titleColor?: string;
  scroll?: boolean;
  style?: ViewStyle;
}> &
  ScrollViewProps;

export function Screen({
  title,
  titleColor,
  children,
  scroll = true,
  style,
  ...scrollProps
}: ScreenProps) {
  const { preferences, palette } = useAccessibility();
  useEffect(() => {
    if (preferences.voiceAssistance) {
      void import("expo-speech").then(({ speak }) => speak(title));
    }
  }, [preferences.voiceAssistance, title]);
  return (
    <View style={[styles.root, { backgroundColor: palette.background }]}>
      {scroll ? (
        <ScrollView
          {...scrollProps}
          contentContainerStyle={[styles.content, style]}
        >
          <AppText
            accessibilityRole="header"
            variant="title"
            style={[styles.title, titleColor ? { color: titleColor } : null]}
          >
            {title}
          </AppText>
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.content, style]}>
          <AppText
            accessibilityRole="header"
            variant="title"
            style={[styles.title, titleColor ? { color: titleColor } : null]}
          >
            {title}
          </AppText>
          {children}
        </View>
      )}
      {preferences.readingGuide ? (
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[styles.readingGuide, { borderColor: palette.primary }]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: {
    flexGrow: 1,
    gap: 14,
    padding: 18,
    paddingBottom: 36,
  },
  title: { fontWeight: "800", marginBottom: 4 },
  readingGuide: {
    position: "absolute",
    top: "48%",
    left: 0,
    right: 0,
    height: 48,
    borderTopWidth: 2,
    borderBottomWidth: 2,
    backgroundColor: "rgba(255,255,255,0.12)",
  },
});
