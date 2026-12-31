import { StyleSheet, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { AppText } from "../../components/AppText";
import { PrimaryButton, SecondaryButton } from "../../components/ui/UiComponents";
import { Screen } from "../../components/Screen";
import type { RootStackParamList } from "../../app/navigation/RootStackParamList";
import { saveAppState } from "../../services/offline/database";
import { useAccessibility } from "../../app/providers/AccessibilityProvider";

type Props = NativeStackScreenProps<RootStackParamList, "Welcome">;

export function WelcomeScreen({ navigation }: Props) {
  const { palette } = useAccessibility();

  async function enter(accountType: "guest" | "student") {
    await saveAppState("campusway_account_type", accountType);
    if (
      typeof navigator !== "undefined" &&
      navigator.geolocation
    ) {
      navigator.geolocation.getCurrentPosition(
        () => undefined,
        () => undefined,
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 },
      );
    }
    navigation.replace("Home");
  }

  return (
    <Screen
      title="CampusWay"
      titleColor={palette.surface}
      scroll={false}
      style={styles.content}
    >
      <View style={styles.hero}>
        <View style={styles.logoMark}>
          <AppText style={styles.logoIcon}>⌂</AppText>
        </View>
        <AppText variant="title" style={styles.brandTitle}>
          Limkokwing
        </AppText>
        <AppText variant="title" style={styles.brandSubtitle}>
          Smart Campus
        </AppText>
        <AppText style={styles.tagline}>
          Find your way. Go campus.
        </AppText>
      </View>
      <View style={[styles.notice, { backgroundColor: palette.warning }]}>
        <AppText style={{ color: palette.warningText, fontWeight: "800" }}>
          Estimated campus map
        </AppText>
        <AppText style={{ color: palette.warningText }} variant="caption">
          Map data is hand-drawn and not field-verified. Routes are estimates
          along the supplied walking network. Student mode is a local demo only;
          no identity provider is configured.
        </AppText>
      </View>
      <PrimaryButton
        label="Continue as guest"
        onPress={() => void enter("guest")}
      />
      <SecondaryButton
        label="Student access (demo only)"
        onPress={() => void enter("student")}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    justifyContent: "center",
    backgroundColor: "#0B1F3A",
  },
  hero: {
    alignItems: "center",
    gap: 8,
  },
  logoMark: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  logoIcon: {
    color: "#1456D6",
    fontSize: 58,
  },
  brandTitle: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 34,
  },
  brandSubtitle: {
    color: "#FFFFFF",
    fontWeight: "800",
  },
  tagline: {
    color: "#D7E2F7",
  },
  notice: { borderRadius: 12, padding: 14, gap: 5 },
});
