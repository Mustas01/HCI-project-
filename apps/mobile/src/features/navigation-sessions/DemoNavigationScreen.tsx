import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import * as Speech from "expo-speech";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import {
  demoNetwork,
  findDemoRoute,
  type CampusNode,
} from "@lku/campus-data";

import { AppButton } from "../../components/AppButton";
import { AppText } from "../../components/AppText";
import { CampusMap } from "../../components/CampusMap";
import { Screen } from "../../components/Screen";
import { useAccessibility } from "../../app/providers/AccessibilityProvider";
import { useCampus } from "../../app/providers/CampusProvider";
import type { RootStackParamList } from "../../app/navigation/RootStackParamList";
import { readAppState } from "../../services/offline/database";
import { stepSensorService } from "../../services/sensors/StepSensorService";

type Props = NativeStackScreenProps<RootStackParamList, "DemoNavigation">;

export function DemoNavigationScreen({ navigation, route }: Props) {
  const { snapshot } = useCampus();
  const { preferences, palette } = useAccessibility();
  const [steps, setSteps] = useState(0);
  const [sensorMessage, setSensorMessage] = useState(
    "Step tracking is separate and off unless previously enabled in Settings.",
  );
  const latestCumulative = useRef<number | null>(null);

  const plannedRoute = useMemo(
    () => findDemoRoute(route.params.originNodeId, route.params.destinationNodeId),
    [route.params.destinationNodeId, route.params.originNodeId],
  );
  const routeEdges = useMemo(
    () => new Set(plannedRoute.edgeIds),
    [plannedRoute.edgeIds],
  );
  const instructions = useMemo(
    () => buildDirections(plannedRoute.nodeIds),
    [plannedRoute.nodeIds],
  );
  const spokenDirections = useMemo(
    () =>
      [
        "Demonstration route. This is not a verified walking path.",
        ...instructions,
        `Planned straight-connector distance ${Math.round(plannedRoute.distanceM)} metres.`,
      ].join(" "),
    [instructions, plannedRoute.distanceM],
  );

  const repeatDirections = useCallback(() => {
    Speech.stop();
    Speech.speak(spokenDirections, {
      rate: preferences.speechRate,
      language: "en",
    });
  }, [preferences.speechRate, spokenDirections]);

  useEffect(() => {
    if (preferences.voiceAssistance) {
      repeatDirections();
    }
    return () => {
      void Speech.stop();
    };
  }, [preferences.voiceAssistance, repeatDirections]);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | null = null;
    void readAppState("navigation_steps_enabled")
      .then(async (enabled) => {
        if (enabled !== "true") {
          return;
        }
        const stopSubscription = await stepSensorService.subscribe((reading) => {
          const current = reading.cumulativeSteps;
          if (
            typeof current !== "number" ||
            !Number.isFinite(current) ||
            current < 0
          ) {
            return;
          }
          const previous = latestCumulative.current;
          if (previous === null || current < previous) {
            latestCumulative.current = current;
            return;
          }
          const delta = current - previous;
          latestCumulative.current = current;
          if (delta > 200) {
            setSensorMessage(
              "The step counter reset or jumped unexpectedly; it was re-baselined. No route progress was inferred.",
            );
            return;
          }
          setSteps((value) => value + delta);
          setSensorMessage(
            "Step estimate is shown separately and is not evidence that this route was walked.",
          );
        });
        if (active) {
          unsubscribe = stopSubscription;
          setSensorMessage(
            "Step sensor active. Counts are separate from planned route progress.",
          );
        } else {
          stopSubscription();
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setSensorMessage(
            error instanceof Error
              ? error.message
              : "Step sensor could not be started.",
          );
        }
      });
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  if (!snapshot) {
    return (
      <Screen title="Route unavailable">
        <AppText>Bundled campus data is not available.</AppText>
      </Screen>
    );
  }

  return (
    <Screen title="Demonstration directions">
      <View style={[styles.banner, { backgroundColor: palette.warning }]}>
        <AppText style={{ color: palette.warningText, fontWeight: "800" }}>
          Demonstration route, not a verified walking path
        </AppText>
        <AppText style={{ color: palette.warningText }}>
          Every connection is proposed and unverified. Do not rely on these
          directions for accessibility or safe pedestrian navigation.
        </AppText>
      </View>
      <AppText variant="title">To {route.params.destinationName}</AppText>
      <AppText>
        From {nodeLabel(route.params.originNodeId)} · planned connector distance{" "}
        {plannedRoute.distanceM.toFixed(1)} m
      </AppText>
      <AppText>
        Step-free route: unavailable. The access status of proposed connectors
        is unknown.
      </AppText>
      <CampusMap
        manifest={snapshot.manifest}
        routeEdgeIds={[...routeEdges]}
      />
      <AppText variant="title">Directions</AppText>
      {instructions.map((instruction, index) => (
        <AppText key={`${index}-${instruction}`}>
          {index + 1}. {instruction}
        </AppText>
      ))}
      <AppButton label="Repeat voice directions" onPress={repeatDirections} />
      <AppText variant="title">Separate step reading</AppText>
      <AppText>Steps counted: {steps}</AppText>
      <AppText>Step-derived distance estimate: {(steps * 0.72).toFixed(1)} m</AppText>
      <AppText variant="caption">
        Planned distance and step-derived distance are separate values. Neither
        step count nor estimated distance proves that this route was followed.
      </AppText>
      <AppText accessibilityLiveRegion="polite">{sensorMessage}</AppText>
      <AppButton
        label="Finish demonstration"
        tone="secondary"
        onPress={() => navigation.goBack()}
      />
    </Screen>
  );
}

function nodeLabel(nodeId: string): string {
  return (
    demoNetwork.nodes.find((node) => node.node_id === nodeId)?.label ?? nodeId
  );
}

function buildDirections(nodeIds: string[]): string[] {
  return nodeIds.slice(1).map((nodeId, index) => {
    const from = nodeLabel(nodeIds[index] ?? "");
    const to = nodeLabel(nodeId);
    const destinationNode: CampusNode | undefined = demoNetwork.nodes.find(
      (node) => node.node_id === nodeId,
    );
    const anchorDescription =
      destinationNode?.anchor_type === "source_point"
        ? "data-supplied entrance point"
        : "map anchor, not a building entrance";
    return `Continue along an unverified straight-line connector from ${from} toward ${to}, a ${anchorDescription}.`;
  });
}

const styles = StyleSheet.create({
  banner: { borderRadius: 12, padding: 12, gap: 5 },
});
