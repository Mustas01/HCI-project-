import { StyleSheet, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { AppButton } from "../../components/AppButton";
import { AppText } from "../../components/AppText";
import { Screen } from "../../components/Screen";
import { useCampus } from "../../app/providers/CampusProvider";
import { useAccessibility } from "../../app/providers/AccessibilityProvider";
import type { RootStackParamList } from "../../app/navigation/RootStackParamList";

type Props = NativeStackScreenProps<RootStackParamList, "Welcome">;

export function WelcomeScreen({ navigation }: Props) {
  const { snapshot, error } = useCampus();
  const { palette } = useAccessibility();
  return (
    <Screen title="Limkokwing Smart Campus" style={styles.content}>
      <AppText>
        Find mapped campus paths and locations. This pilot uses local drawing
        metres; it is not GPS-enabled or field-verified.
      </AppText>
      <View style={styles.notice}>
        <AppText variant="caption">
          Before you begin: navigation works without step or location
          permissions. Step counting and precise location are separate opt-ins.
          Offline checkpoint scans remain pending until the server validates
          them.
        </AppText>
      </View>
      {snapshot?.manifest.contains_unverified_data ? (
        <View style={[styles.warning, { backgroundColor: palette.warning }]}>
          <AppText style={{ color: palette.warningText }}>
            Unverified map data
          </AppText>
        </View>
      ) : null}
      {error ? <AppText accessibilityLiveRegion="polite">{error}</AppText> : null}
      <AppButton
        label="Continue as guest"
        onPress={() => navigation.replace("Home")}
      />
      <AppButton
        label="Sign in (identity provider not configured)"
        tone="secondary"
        disabled
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { justifyContent: "center" },
  notice: {
    borderWidth: 1,
    borderColor: "#B68725",
    borderRadius: 12,
    padding: 14,
  },
  warning: {
    backgroundColor: "#FFF2C6",
    padding: 12,
    borderRadius: 10,
  },
});
