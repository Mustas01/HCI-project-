import { AppState, StyleSheet, View } from "react-native";
import { useEffect, useRef, useState } from "react";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { AppButton } from "../../components/AppButton";
import { AppText } from "../../components/AppText";
import { Screen } from "../../components/Screen";
import { useCampus } from "../../app/providers/CampusProvider";
import { useAccessibility } from "../../app/providers/AccessibilityProvider";
import type { RootStackParamList } from "../../app/navigation/RootStackParamList";
import { getAuthProvider } from "../../services/auth/AuthProvider";
import { stepSensorService } from "../../services/sensors/StepSensorService";
import {
  ActivityController,
  activeActivitySessionId,
} from "./ActivityController";

type Props = NativeStackScreenProps<RootStackParamList, "Activity">;

export function ActivityScreen(_props: Props) {
  const { snapshot, online, refreshPendingEvents } = useCampus();
  const { palette } = useAccessibility();
  const [controller, setController] = useState<ActivityController | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const unsubscribeRef = useRef<(() => void) | null>(null);
  const accountType = getAuthProvider().accountType;
  const registered =
    accountType === "student" || accountType === "staff";

  useEffect(() => {
    let active = true;
    void activeActivitySessionId()
      .then(async (sessionId) => {
        if (!sessionId || !active) {
          return;
        }
        const restored = await ActivityController.restore(sessionId);
        if (active && restored?.state.status === "active") {
          setController(restored);
        }
      })
      .catch((restoreError: unknown) => {
        if (active) {
          setError(
            restoreError instanceof Error
              ? restoreError.message
              : "Activity session could not be restored.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!controller) {
      return;
    }
    let active = true;
    const stop = () => {
      unsubscribeRef.current?.();
      unsubscribeRef.current = null;
    };
    const start = async () => {
      if (!active || AppState.currentState !== "active") {
        return;
      }
      try {
        unsubscribeRef.current = await stepSensorService.subscribe(
          async (reading) => {
            try {
              await controller.recordStep(reading);
              await refreshPendingEvents();
              setRevision((value) => value + 1);
            } catch (recordError) {
              setError(
                recordError instanceof Error
                  ? recordError.message
                  : "Activity steps could not be saved.",
              );
            }
          },
        );
      } catch (sensorError) {
        setError(
          sensorError instanceof Error
            ? sensorError.message
            : "Activity sensor is unavailable.",
        );
      }
    };
    const appState = AppState.addEventListener("change", (status) => {
      if (status === "active") {
        void start();
      } else {
        stop();
      }
    });
    void start();
    return () => {
      active = false;
      appState.remove();
      stop();
    };
  }, [controller, refreshPendingEvents]);

  async function startActivity() {
    if (!snapshot) {
      return;
    }
    setError(null);
    try {
      const next = await ActivityController.start(snapshot.campus.id);
      setController(next);
      setRevision((value) => value + 1);
    } catch (startError) {
      setError(
        startError instanceof Error
          ? startError.message
          : "Activity session could not start.",
      );
    }
  }

  async function stopActivity() {
    if (!controller) {
      return;
    }
    try {
      unsubscribeRef.current?.();
      unsubscribeRef.current = null;
      await controller.finish();
      setController(null);
      setRevision((value) => value + 1);
    } catch (finishError) {
      setError(
        finishError instanceof Error
          ? finishError.message
          : "Activity session could not be completed.",
      );
    }
  }

  return (
    <Screen title="Separate activity mode">
      <View
        style={[
          styles.notice,
          { borderColor: palette.border, backgroundColor: palette.surface },
        ]}
      >
        <AppText style={{ fontWeight: "800" }}>Separate opt-in required</AppText>
        <AppText variant="caption">
          Activity mode records step measurements for an on-campus activity
          session. It is separate from route navigation and does not prove a
          walked route. You can stop the session at any time.
        </AppText>
      </View>
      {!registered ? (
        <AppText>
          Activity mode is available only to signed-in students or staff. The
          identity provider is not configured in this development build.
        </AppText>
      ) : null}
      {!online ? (
        <AppText>
          Activity mode needs a network connection to create the registered
          session and record consent. Navigation remains available offline.
        </AppText>
      ) : null}
      {controller ? (
        <>
          <AppText
            accessibilityLiveRegion="polite"
            accessibilityLabel={`Activity steps update ${revision}: ${controller.totalSteps}`}
          >
            Activity steps: {controller.totalSteps}
          </AppText>
          <AppText variant="caption">
            Step events are stored locally and retried idempotently if the
            connection drops. Expo Pedometer updates stop in the background.
          </AppText>
          <AppButton label="Stop activity session" onPress={() => void stopActivity()} />
        </>
      ) : (
        <AppButton
          label="Agree and start activity mode"
          disabled={!registered || !online || !snapshot}
          onPress={() => void startActivity()}
        />
      )}
      {error ? <AppText accessibilityLiveRegion="assertive">{error}</AppText> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  notice: { borderWidth: 1, borderRadius: 12, padding: 14, gap: 5 },
});
