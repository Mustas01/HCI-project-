import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type ViewStyle,
} from "react-native";
import type { ReactNode } from "react";

import { AppText } from "../AppText";
import { useAccessibility } from "../../app/providers/AccessibilityProvider";
import { radii, shadow, spacing, typography } from "../../theme/tokens";

export function PrimaryButton({
  label,
  onPress,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { palette } = useAccessibility();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.primary,
        {
          backgroundColor: disabled ? palette.border : palette.primary,
          opacity: pressed ? 0.82 : 1,
        },
      ]}
    >
      <AppText style={[styles.buttonText, { color: palette.onPrimary }]}>
        {label}
      </AppText>
    </Pressable>
  );
}

export function SecondaryButton({
  label,
  onPress,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { palette } = useAccessibility();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.secondary,
        {
          borderColor: palette.border,
          backgroundColor: palette.surface,
          opacity: pressed ? 0.82 : 1,
        },
      ]}
    >
      <AppText style={{ color: palette.text, fontWeight: "700" }}>
        {label}
      </AppText>
    </Pressable>
  );
}

export function IconButton({
  label,
  symbol,
  onPress,
}: {
  label: string;
  symbol: string;
  onPress: () => void;
}) {
  const { palette } = useAccessibility();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[
        styles.iconButton,
        { backgroundColor: palette.surface, borderColor: palette.border },
        shadow,
      ]}
    >
      <AppText style={{ fontSize: typography.sizes.lg, color: palette.text }}>
        {symbol}
      </AppText>
    </Pressable>
  );
}

export function SearchPill({
  value,
  onChangeText,
  placeholder,
}: {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
}) {
  const { palette } = useAccessibility();
  return (
    <View
      style={[
        styles.search,
        { backgroundColor: palette.surface, borderColor: palette.border },
        shadow,
      ]}
    >
      <AppText style={{ color: palette.mutedText }}>⌕</AppText>
      <TextInput
        accessibilityLabel={placeholder}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={palette.mutedText}
        style={[styles.searchInput, { color: palette.text }]}
      />
    </View>
  );
}

export function BottomSheet({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const { palette } = useAccessibility();
  return (
    <View
      style={[
        styles.sheet,
        { backgroundColor: palette.surface, borderColor: palette.border },
        style,
      ]}
    >
      <View style={[styles.grab, { backgroundColor: palette.border }]} />
      {children}
    </View>
  );
}

export function InstructionCard({
  action,
  distance,
}: {
  action: string;
  distance: string;
}) {
  return (
    <View style={[styles.instruction, shadow]}>
      <AppText style={styles.instructionAction}>{action}</AppText>
      <AppText style={styles.instructionDistance}>{distance}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  primary: {
    minHeight: 52,
    height: 52,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing[6],
  },
  secondary: {
    minHeight: 52,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing[4],
  },
  buttonText: {
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.semibold,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: radii.circle,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  search: {
    height: 56,
    borderRadius: radii.pill,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[2],
    paddingHorizontal: spacing[4],
  },
  searchInput: {
    flex: 1,
    height: 52,
    fontSize: typography.sizes.md,
  },
  sheet: {
    borderRadius: radii.sheet,
    borderWidth: 1,
    padding: spacing[4],
  },
  grab: {
    width: 44,
    height: 4,
    borderRadius: radii.pill,
    alignSelf: "center",
    marginBottom: spacing[3],
  },
  instruction: {
    borderRadius: 20,
    backgroundColor: "#101828",
    minHeight: 112,
    justifyContent: "center",
    paddingHorizontal: spacing[4],
  },
  instructionAction: {
    color: "#FFFFFF",
    fontSize: typography.sizes.display,
    fontWeight: typography.weights.bold,
  },
  instructionDistance: {
    color: "#E4E7EC",
    fontSize: typography.sizes.xxl,
  },
});
