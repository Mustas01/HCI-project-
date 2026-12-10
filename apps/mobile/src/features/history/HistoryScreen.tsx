import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { AppText } from "../../components/AppText";
import { Screen } from "../../components/Screen";
import { useCampus } from "../../app/providers/CampusProvider";
import { useAccessibility } from "../../app/providers/AccessibilityProvider";
import type { RootStackParamList } from "../../app/navigation/RootStackParamList";
import { campusApi } from "../../services/api/CampusApi";
import { getAuthProvider } from "../../services/auth/AuthProvider";

type Props = NativeStackScreenProps<RootStackParamList, "History">;

function display(record: Record<string, unknown>, key: string): string {
  const value = record[key];
  return typeof value === "string" || typeof value === "number"
    ? String(value)
    : "unavailable";
}

export function HistoryScreen(_props: Props) {
  const { snapshot } = useCampus();
  const { palette } = useAccessibility();
  const [navigationHistory, setNavigationHistory] = useState<
    Array<Record<string, unknown>>
  >([]);
  const [activityHistory, setActivityHistory] = useState<
    Array<Record<string, unknown>>
  >([]);
  const [error, setError] = useState<string | null>(null);
  const [activityMessage, setActivityMessage] = useState<string | null>(null);
  const isRegistered = ["student", "staff"].includes(
    getAuthProvider().accountType,
  );

  useEffect(() => {
    if (!snapshot) {
      return;
    }
    let active = true;
    void campusApi
      .getNavigationHistory(snapshot.campus.id)
      .then((records) => {
        if (active) {
          setNavigationHistory(records);
        }
      })
      .catch((historyError: unknown) => {
        if (active) {
          setError(
            historyError instanceof Error
              ? historyError.message
              : "Navigation history could not be loaded.",
          );
        }
      });
    if (isRegistered) {
      void campusApi
        .getActivityHistory(snapshot.campus.id)
        .then((records) => {
          if (active) {
            setActivityHistory(records);
            setActivityMessage(null);
          }
        })
        .catch((historyError: unknown) => {
          if (active) {
            setActivityMessage(
              historyError instanceof Error
                ? historyError.message
                : "Activity history could not be loaded.",
            );
          }
        });
    } else {
      setActivityMessage(
        "Activity history is private to registered student and staff accounts.",
      );
    }
    return () => {
      active = false;
    };
  }, [snapshot, isRegistered]);

  return (
    <Screen title="Your history">
      <AppText variant="title">Navigation sessions</AppText>
      {navigationHistory.map((record) => (
        <View
          key={display(record, "id")}
          style={[
            styles.record,
            { borderColor: palette.border, backgroundColor: palette.surface },
          ]}
        >
          <AppText>Status: {display(record, "status")}</AppText>
          <AppText>Planned distance: {display(record, "planned_distance_m")} m</AppText>
          <AppText>Steps: {display(record, "total_steps")}</AppText>
          <AppText>Arrival: {display(record, "arrival_method")}</AppText>
          <AppText variant="caption">Started: {display(record, "started_at")}</AppText>
        </View>
      ))}
      {!navigationHistory.length && !error ? (
        <AppText>No server-synchronized navigation sessions were found.</AppText>
      ) : null}
      {error ? <AppText accessibilityLiveRegion="assertive">{error}</AppText> : null}
      <AppText variant="title">Activity sessions</AppText>
      {activityMessage ? <AppText>{activityMessage}</AppText> : null}
      {activityHistory.map((record) => (
        <View
          key={display(record, "id")}
          style={[
            styles.record,
            { borderColor: palette.border, backgroundColor: palette.surface },
          ]}
        >
          <AppText>Status: {display(record, "status")}</AppText>
          <AppText>Steps: {display(record, "total_steps")}</AppText>
          <AppText variant="caption">Started: {display(record, "started_at")}</AppText>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  record: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 4 },
});
