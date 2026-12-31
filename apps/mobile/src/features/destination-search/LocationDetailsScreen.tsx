import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import {
  getNavigationDestination,
  routeToNavigationDestination,
} from "@lku/campus-data";

import { PrimaryButton, SecondaryButton, BottomSheet } from "../../components/ui/UiComponents";
import { AppText } from "../../components/AppText";
import { CampusMap } from "../../components/CampusMap";
import { Screen } from "../../components/Screen";
import { useCampus } from "../../app/providers/CampusProvider";
import type { RootStackParamList } from "../../app/navigation/RootStackParamList";
import { useAccessibility } from "../../app/providers/AccessibilityProvider";

type Props = NativeStackScreenProps<RootStackParamList, "LocationDetails">;

export function LocationDetailsScreen({ navigation, route }: Props) {
  const { snapshot } = useCampus();
  const { palette } = useAccessibility();
  const destination = getNavigationDestination(route.params.locationId);
  const [stepFree, setStepFree] = useState(false);
  const startPoint: readonly [number, number] = [-13.238238, 8.45095];
  const plannedRoute = useMemo(
    () =>
      destination
        ? routeToNavigationDestination(startPoint, destination, stepFree)
        : null,
    [destination, stepFree],
  );

  if (!snapshot || !destination) {
    return (
      <Screen title="Location unavailable">
        <AppText>This destination is not present in the bundled data.</AppText>
      </Screen>
    );
  }

  return (
    <Screen title={destination.name}>
      <BottomSheet>
        <AppText>
          {destination.kind === "room" ? "Room" : "Building"} · {destination.buildingId}
        </AppText>
        {destination.floor ? <AppText>Floor: {destination.floor}</AppText> : null}
        {destination.roomCode && destination.kind === "room" ? (
          <AppText variant="caption">Room: {destination.roomCode}</AppText>
        ) : null}
      </BottomSheet>
      <View style={[styles.estimate, { backgroundColor: palette.warning }]}>
        <AppText style={{ color: palette.warningText, fontWeight: "800" }}>
          Estimated route
        </AppText>
        <AppText style={{ color: palette.warningText }} variant="caption">
          Map data is hand-drawn and not field-verified. Indoor directions are
          not available yet.
        </AppText>
      </View>
      <CampusMap
        manifest={snapshot.manifest}
        selectedFeatureId={destination.buildingId}
        routeCoordinates={plannedRoute?.coordinates}
      />
      <AppText>
        Doors: {destination.doorIds.join(", ") || "No mapped doors"}
      </AppText>
      <SecondaryButton
        label={stepFree ? "On · Step-free routing" : "Off · Step-free routing"}
        onPress={() => setStepFree((value) => !value)}
      />
      {plannedRoute ? (
        <>
          <AppText variant="title">
            {plannedRoute.distanceM.toFixed(0)} m · {plannedRoute.estimatedMinutes} min
          </AppText>
          <AppText variant="caption">
            From the estimated main gate ENT-1 to the nearest reachable door.
          </AppText>
          <PrimaryButton
            label="Route options"
            onPress={() =>
              navigation.navigate("RoutePreview", {
                originCheckpointCode: "ENT-1",
                destinationNodeId: destination.id,
                destinationName: destination.name,
                stepFree,
              })
            }
          />
        </>
      ) : (
        <View style={[styles.noRoute, { borderColor: palette.border }]}>
          <AppText style={{ fontWeight: "800" }}>No route found</AppText>
          <AppText>
            This destination has no reachable mapped door for the selected mode.
            {stepFree
              ? " Try the normal route if stairs are acceptable."
              : " Choose a different start point or another destination."}
          </AppText>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  estimate: { borderRadius: 12, padding: 12, gap: 5 },
  noRoute: { borderWidth: 1, borderRadius: 12, padding: 14, gap: 6 },
});
