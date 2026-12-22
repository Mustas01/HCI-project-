import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import {
  demoNetwork,
  findDemoRoute,
  getCampusLocation,
} from "@lku/campus-data";

import { AppButton } from "../../components/AppButton";
import { AppText } from "../../components/AppText";
import { CampusMap } from "../../components/CampusMap";
import { Screen } from "../../components/Screen";
import { useCampus } from "../../app/providers/CampusProvider";
import { useNavigationDraft } from "../../app/providers/NavigationDraftProvider";
import { getDefaultDemoOriginNodeId } from "../../services/campus/CampusDataService";
import type { RootStackParamList } from "../../app/navigation/RootStackParamList";
import { useAccessibility } from "../../app/providers/AccessibilityProvider";

type Props = NativeStackScreenProps<RootStackParamList, "LocationDetails">;

export function LocationDetailsScreen({ navigation, route }: Props) {
  const { snapshot } = useCampus();
  const { originNodeId } = useNavigationDraft();
  const { palette } = useAccessibility();
  const location = getCampusLocation(route.params.locationId);
  const [selectedOriginNodeId, setSelectedOriginNodeId] = useState(
    originNodeId ?? getDefaultDemoOriginNodeId(),
  );
  const [showOriginChoices, setShowOriginChoices] = useState(false);

  const originNode = demoNetwork.nodes.find(
    (node) => node.node_id === selectedOriginNodeId,
  );
  const destinationNodeId = location?.nodeId ?? null;
  const resolvedDestinationNodeId = destinationNodeId;
  const plannedRoute = useMemo(() => {
    if (!resolvedDestinationNodeId) {
      return null;
    }
    try {
      return findDemoRoute(selectedOriginNodeId, resolvedDestinationNodeId);
    } catch {
      return null;
    }
  }, [resolvedDestinationNodeId, selectedOriginNodeId]);

  if (!snapshot || !location) {
    return (
      <Screen title="Location unavailable">
        <AppText>This location is not present in the bundled data package.</AppText>
      </Screen>
    );
  }

  const featureProperties = location.feature?.properties;
  const sourceDescription =
    typeof featureProperties?.contents === "string"
      ? featureProperties.contents
      : location.description;

  return (
    <Screen title={location.name}>
      <View style={[styles.banner, { backgroundColor: palette.warning }]}>
        <AppText style={{ color: palette.warningText, fontWeight: "800" }}>
          Demonstration route, not a verified walking path
        </AppText>
        <AppText style={{ color: palette.warningText }} variant="caption">
          Routing uses proposed straight-line connectors. Production routing is
          disabled until field-surveyed paths are added.
        </AppText>
      </View>
      <AppText>
        {location.category} · {location.id}
      </AppText>
      {sourceDescription ? <AppText>{sourceDescription}</AppText> : null}
      {location.mapped && location.feature ? (
        <>
          <AppText>
            Geometry source: google_my_maps · estimated from imagery
          </AppText>
          <AppText variant="caption">
            Destination is a map anchor derived from the supplied feature
            geometry, not a verified entrance or front door.
          </AppText>
          <CampusMap
            manifest={snapshot.manifest}
            selectedFeatureId={location.id}
          />
          <AppText variant="caption">
            Geometry is supplied as WGS84 longitude, latitude. The footprint
            remains imagery-estimated.
          </AppText>
          {location.nodeId ? (
            <>
              <AppText variant="title">Choose a demonstration start point</AppText>
              <AppText>
                {originNode
                  ? `Current start: ${originNode.label}`
                  : "Select a data-derived map anchor."}
              </AppText>
              <AppButton
                label={showOriginChoices ? "Hide start points" : "Change start point"}
                tone="secondary"
                onPress={() => setShowOriginChoices((value) => !value)}
              />
              {showOriginChoices
                ? demoNetwork.nodes.map((node) => (
                    <AppButton
                      key={node.node_id}
                      label={`${selectedOriginNodeId === node.node_id ? "Selected · " : ""}${node.label} (${node.node_type.replaceAll("_", " ")})`}
                      tone="quiet"
                      onPress={() => {
                        setSelectedOriginNodeId(node.node_id);
                        setShowOriginChoices(false);
                      }}
                    />
                  ))
                : null}
              <AppText>
                Step-free route: unavailable. Proposed connectors have unknown
                access status, so the app does not claim they are step-free.
              </AppText>
              {plannedRoute && resolvedDestinationNodeId ? (
                <>
                  <AppText>
                    Demonstration distance: {plannedRoute.distanceM.toFixed(1)} m
                  </AppText>
                  <AppButton
                    label="Start demonstration directions"
                    onPress={() =>
                      navigation.navigate("DemoNavigation", {
                        originNodeId: selectedOriginNodeId,
                        destinationNodeId: resolvedDestinationNodeId,
                        destinationName: location.name,
                      })
                    }
                  />
                </>
              ) : (
                <AppText>No demonstration route is available for this anchor.</AppText>
              )}
            </>
          ) : (
            <AppText>No graph anchor is available for this real-data feature.</AppText>
          )}
        </>
      ) : (
        <View style={[styles.unmapped, { borderColor: palette.border }]}>
          <AppText style={{ fontWeight: "800" }}>Not mapped yet</AppText>
          <AppText>
            This room or legend entry has no real-data geometry. The drawing is
            used only for labels and does not provide this location's position.
          </AppText>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  banner: { borderRadius: 12, padding: 12, gap: 5 },
  unmapped: { borderWidth: 1, borderRadius: 12, padding: 14, gap: 6 },
});
