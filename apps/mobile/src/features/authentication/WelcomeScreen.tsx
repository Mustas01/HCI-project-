import { StyleSheet, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { AppButton } from "../../components/AppButton";
import { AppText } from "../../components/AppText";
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
    <Screen title="CampusWay" style={styles.content}>
      <AppText variant="title" style={styles.subtitle}>
        Find your way around campus.
      </AppText>
      <AppText>
        Explore real-data building and site locations for Limkokwing University
        Sierra Leone.
      </AppText>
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
      <AppText variant="caption">
        Step tracking is optional and separate from location. Camera and motion
        permissions are requested only when you choose those features.
      </AppText>
      <AppButton
        label="Continue as guest"
        onPress={() => void enter("guest")}
      />
      <AppButton
        label="Student access (demo only)"
        tone="secondary"
        onPress={() => void enter("student")}
      />
      <AppText style={{ color: palette.mutedText }} variant="caption">
        Student demo mode is not an authenticated university account.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { justifyContent: "center" },
  subtitle: { color: "#087A52", fontWeight: "800" },
  notice: { borderRadius: 12, padding: 14, gap: 5 },
});
