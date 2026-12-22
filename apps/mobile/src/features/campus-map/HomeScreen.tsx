import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { AppButton } from "../../components/AppButton";
import { AppText } from "../../components/AppText";
import { CampusMap } from "../../components/CampusMap";
import { Screen } from "../../components/Screen";
import { useCampus } from "../../app/providers/CampusProvider";
import { useAccessibility } from "../../app/providers/AccessibilityProvider";
import type { RootStackParamList } from "../../app/navigation/RootStackParamList";
import { useNavigationDraft } from "../../app/providers/NavigationDraftProvider";
import { readAppState } from "../../services/offline/database";
import { demoCheckpoints } from "@lku/campus-data";

type Props = NativeStackScreenProps<RootStackParamList, "Home">;

export function HomeScreen({ navigation }: Props) {
  const { snapshot, loading, error, refresh } = useCampus();
  const { palette } = useAccessibility();
  const { originCheckpointCode, originNodeId } = useNavigationDraft();
  const [accountType, setAccountType] = useState<"guest" | "student">("guest");

  useEffect(() => {
    let active = true;
    void readAppState("campusway_account_type").then((value) => {
      if (active && value === "student") {
        setAccountType("student");
      }
    });
    return () => {
      active = false;
    };
  }, []);

  if (loading && !snapshot) {
    return (
      <Screen title="CampusWay">
        <ActivityIndicator accessibilityLabel="Loading bundled campus data" />
      </Screen>
    );
  }
  if (!snapshot) {
    return (
      <Screen title="Campus data unavailable">
        <AppText>{error ?? "The bundled real-data package could not load."}</AppText>
        <AppButton label="Try again" onPress={() => void refresh()} />
      </Screen>
    );
  }

  return (
    <Screen title="CampusWay">
      <View style={[styles.banner, { backgroundColor: palette.warning }]}>
        <AppText style={{ color: palette.warningText, fontWeight: "800" }}>
          Demonstration route, not a verified walking path
        </AppText>
        <AppText style={{ color: palette.warningText }} variant="caption">
          Real-data geometry · EPSG:4326 · imagery-estimated · production
          routing disabled
        </AppText>
      </View>
      <AppText variant="caption">
        {accountType === "student"
          ? "Student access · demo only (not authenticated)"
          : "Guest access"}
      </AppText>
      <CampusMap manifest={snapshot.manifest} />
      <AppText variant="caption">
        {snapshot.manifest.buildings.length} real-data building footprints ·{" "}
        {snapshot.manifest.facilities.length} site features ·{" "}
        {snapshot.manifest.network_nodes.length} demo map anchors
      </AppText>
      <View style={styles.actions}>
        <AppButton
          label="Search campus locations"
          onPress={() => navigation.navigate("Search")}
        />
        <AppButton
          label="Scan a demo QR checkpoint"
          tone="secondary"
          onPress={() => navigation.navigate("QRScanner")}
        />
        <AppButton
          label="Accessibility & step settings"
          tone="secondary"
          onPress={() => navigation.navigate("Settings")}
        />
      </View>
      {originNodeId ? (
        <AppText accessibilityLiveRegion="polite">
          Demo start selected: {originCheckpointCode} · {originNodeId}
        </AppText>
      ) : (
        <AppText>
          Choose a proposed demo checkpoint or a data-derived entrance as your
          route start. Entrances are not described as building doors.
        </AppText>
      )}
      <AppText variant="caption">
        Uninstalled demo checkpoint IDs:{" "}
        {demoCheckpoints.map((checkpoint) => checkpoint.code).join(", ")}
      </AppText>
      <AppText variant="title">Known limitations</AppText>
      <AppText>
        There are no verified pedestrian paths, mapped rooms, or surveyed
        checkpoints. The drawing is used only for names and legend text.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  banner: { borderRadius: 12, padding: 12, gap: 5 },
  actions: { gap: 8 },
});
