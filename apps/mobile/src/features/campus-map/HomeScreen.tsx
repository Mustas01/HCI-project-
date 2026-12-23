import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { AppButton } from "../../components/AppButton";
import { AppText } from "../../components/AppText";
import { CampusMap } from "../../components/CampusMap";
import { Screen } from "../../components/Screen";
import { useCampus } from "../../app/providers/CampusProvider";
import type { RootStackParamList } from "../../app/navigation/RootStackParamList";
import { useNavigationDraft } from "../../app/providers/NavigationDraftProvider";
import { readAppState } from "../../services/offline/database";
import { campusMapPresets } from "../../components/mapPresets";

type Props = NativeStackScreenProps<RootStackParamList, "Home">;

export function HomeScreen({ navigation }: Props) {
  const { snapshot, loading, error, refresh } = useCampus();
  const { originCheckpointCode, originNodeId } = useNavigationDraft();
  const [accountType, setAccountType] = useState<"guest" | "student">("guest");
  const [mapMode, setMapMode] = useState<"3d" | "2d">("3d");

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
      <AppText variant="caption">
        {accountType === "student"
          ? "Student access · demo only (not authenticated)"
          : "Guest access"}
      </AppText>
      <CampusMap
        manifest={snapshot.manifest}
        pitch={mapMode === "3d" ? campusMapPresets.home.pitch : campusMapPresets.twoD.pitch}
        bearing={mapMode === "3d" ? campusMapPresets.home.bearing : campusMapPresets.twoD.bearing}
        zoom={campusMapPresets.home.zoom}
      />
      <AppButton
        label={mapMode === "3d" ? "Switch to 2D" : "Switch to 3D"}
        tone="secondary"
        onPress={() =>
          setMapMode((current) => (current === "3d" ? "2d" : "3d"))
        }
      />
      <AppText variant="caption">
        {snapshot.manifest.buildings.length} building footprints ·{" "}
        {snapshot.manifest.network_edges.length} mapped network sections ·{" "}
        {snapshot.manifest.network_nodes.length} doors and gates
      </AppText>
      <View style={styles.actions}>
        <AppButton
          label="Search campus locations"
          onPress={() => navigation.navigate("Search")}
        />
        <AppButton
          label="Accessibility & step settings"
          tone="secondary"
          onPress={() => navigation.navigate("Settings")}
        />
      </View>
      {originNodeId ? (
        <AppText accessibilityLiveRegion="polite">
          Start point: {originCheckpointCode} · {originNodeId}
        </AppText>
      ) : (
        <AppText>
          Where do you want to go? Search for a building or room.
        </AppText>
      )}
      <AppText variant="title">Known limitations</AppText>
      <AppText>
        Map data is estimated and not field-verified. Indoor directions are
        not available yet.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  banner: { borderRadius: 12, padding: 12, gap: 5 },
  actions: { gap: 8 },
});
