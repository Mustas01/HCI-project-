import { useCallback, useEffect, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import * as Speech from "expo-speech";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import {
  getNavigationDestination,
  routeToNavigationDestination,
} from "@lku/campus-data";

import { AppButton } from "../../components/AppButton";
import { AppText } from "../../components/AppText";
import { CampusMap } from "../../components/CampusMap";
import { Screen } from "../../components/Screen";
import { useAccessibility } from "../../app/providers/AccessibilityProvider";
import { useCampus } from "../../app/providers/CampusProvider";
import type { RootStackParamList } from "../../app/navigation/RootStackParamList";

type Props = NativeStackScreenProps<RootStackParamList, "DemoNavigation">;

export function DemoNavigationScreen({ navigation, route }: Props) {
  const { snapshot } = useCampus();
  const { preferences, palette } = useAccessibility();
  const destination = getNavigationDestination(route.params.destinationNodeId);
  const [voiceEnabled, setVoiceEnabled] = useState(preferences.voiceAssistance);

  const plannedRoute = useMemo(
    () =>
      destination
        ? routeToNavigationDestination(
            [-13.238238, 8.45095],
            destination,
            route.params.stepFree ?? false,
          )
        : null,
    [destination, route.params.stepFree],
  );

  const instruction = plannedRoute
    ? `Head straight for ${plannedRoute.distanceM.toFixed(0)} metres`
    : "Route unavailable";

  const announce = useCallback(() => {
    if (!voiceEnabled) return;
    void Speech.stop();
    Speech.speak(
      `Estimated route to ${route.params.destinationName}. ${instruction}. Indoor directions are not available.`,
      { rate: preferences.speechRate, language: "en" },
    );
  }, [instruction, preferences.speechRate, route.params.destinationName, voiceEnabled]);

  useEffect(() => {
    announce();
    return () => {
      void Speech.stop();
    };
  }, [announce]);

  if (!snapshot || !destination) {
    return (
      <Screen title="Route unavailable">
        <AppText>Destination or campus data is unavailable.</AppText>
      </Screen>
    );
  }

  return (
    <Screen title="Estimated navigation">
      <View style={[styles.card, { backgroundColor: "#172B24" }]}>
        <AppText style={styles.cardText}>
          {plannedRoute ? instruction : "No estimated route"}
        </AppText>
        <AppText style={styles.cardCaption}>
          {plannedRoute
            ? "Keep heading along the mapped network"
            : "Choose a gate or another destination"}
        </AppText>
      </View>
      <View style={[styles.banner, { backgroundColor: palette.warning }]}>
        <AppText style={{ color: palette.warningText, fontWeight: "800" }}>
          Map data is estimated and not yet field-verified
        </AppText>
      </View>
      {plannedRoute ? (
        <CampusMap
          manifest={snapshot.manifest}
          routeEdgeIds={plannedRoute.edgeIds}
          routeCoordinates={plannedRoute.coordinates}
        />
      ) : null}
      <AppText>
        {destination.name}
        {destination.floor ? ` · ${destination.floor}` : ""}
      </AppText>
      {plannedRoute ? (
        <AppText variant="title">
          {plannedRoute.estimatedMinutes} min · {plannedRoute.distanceM.toFixed(0)} m
        </AppText>
      ) : null}
      <AppText variant="caption">
        Step-free: {route.params.stepFree ? "enabled" : "normal"} ·
        stairs and routes are estimates, not field-verified.
      </AppText>
      <View style={styles.actions}>
        <AppButton
          label={voiceEnabled ? "Voice on" : "Voice off"}
          tone="secondary"
          onPress={() => setVoiceEnabled((value) => !value)}
        />
        <AppButton
          label="Repeat instruction"
          tone="secondary"
          onPress={announce}
        />
        <AppButton
          label="End"
          onPress={() => navigation.navigate("Home")}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    padding: 18,
    gap: 6,
  },
  cardText: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "800",
  },
  cardCaption: {
    color: "#DCE6E0",
  },
  banner: {
    borderRadius: 12,
    padding: 12,
  },
  actions: {
    gap: 8,
  },
});
