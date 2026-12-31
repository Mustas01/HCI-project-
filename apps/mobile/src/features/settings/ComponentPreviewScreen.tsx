import { View } from "react-native";

import { AppText } from "../../components/AppText";
import { Screen } from "../../components/Screen";
import {
  BottomSheet,
  IconButton,
  InstructionCard,
  PrimaryButton,
  SearchPill,
  SecondaryButton,
} from "../../components/ui/UiComponents";
import { useAccessibility } from "../../app/providers/AccessibilityProvider";
import { colors, radii, spacing } from "../../theme/tokens";

export function ComponentPreviewScreen() {
  const { palette } = useAccessibility();
  return (
    <Screen title="Component preview">
      <SearchPill
        value=""
        onChangeText={() => undefined}
        placeholder="Search a location..."
      />
      <PrimaryButton label="Primary button" onPress={() => undefined} />
      <SecondaryButton label="Secondary button" onPress={() => undefined} />
      <View style={{ flexDirection: "row", gap: spacing[3] }}>
        <IconButton label="My location" symbol="⌖" onPress={() => undefined} />
        <IconButton label="Layers" symbol="◫" onPress={() => undefined} />
      </View>
      <InstructionCard action="Turn right" distance="in 50 m" />
      <BottomSheet>
        <AppText variant="title">Bottom sheet</AppText>
        <AppText>Components use the 3D rebuild design tokens.</AppText>
      </BottomSheet>
      <View
        style={{
          borderRadius: radii.card,
          backgroundColor: colors.dark.appBackground,
          padding: spacing[4],
          gap: spacing[3],
        }}
      >
        <AppText style={{ color: colors.dark.ink, fontWeight: "700" }}>
          Dark theme preview
        </AppText>
        <View
          style={{
            borderRadius: radii.card,
            backgroundColor: colors.dark.surface,
            padding: spacing[4],
          }}
        >
          <AppText style={{ color: colors.dark.body }}>
            Surface, route, and instruction colors
          </AppText>
        </View>
        <PrimaryButton label="Dark action" onPress={() => undefined} />
      </View>
      <AppText>Surface: {palette.surface}</AppText>
      <AppText>Brand: {palette.primary}</AppText>
    </Screen>
  );
}
