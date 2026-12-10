import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { AppButton } from "../../components/AppButton";
import { AppText } from "../../components/AppText";
import { Screen } from "../../components/Screen";
import { useAccessibility } from "../../app/providers/AccessibilityProvider";
import { useCampus } from "../../app/providers/CampusProvider";
import type { RootStackParamList } from "../../app/navigation/RootStackParamList";
import { campusApi } from "../../services/api/CampusApi";
import { readAppState, saveAppState } from "../../services/offline/database";
import {
  stepSensorService,
  type StepPermissionStatus,
} from "../../services/sensors/StepSensorService";

type Props = NativeStackScreenProps<RootStackParamList, "Settings">;

export function SettingsScreen(_props: Props) {
  const { preferences, updatePreferences, palette } = useAccessibility();
  const { snapshot, online } = useCampus();
  const [stepEnabled, setStepEnabled] = useState(false);
  const [permission, setPermission] = useState<StepPermissionStatus | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    void Promise.all([
      readAppState("navigation_steps_enabled"),
      stepSensorService.checkPermission(),
    ])
      .then(([enabled, stepStatus]) => {
        if (active) {
          setStepEnabled(enabled === "true");
          setPermission(stepStatus);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setMessage(
            error instanceof Error
              ? error.message
              : "Step permissions could not be checked.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  async function enableStepTracking() {
    if (!snapshot) {
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      if (!online) {
        throw new Error(
          "Connect to the network to save step-count consent before requesting sensor permission.",
        );
      }
      await campusApi.recordConsent(
        snapshot.campus.id,
        "navigation_steps",
        true,
      );
      const status = await stepSensorService.requestPermission();
      setPermission(status);
      if (!status.available || !status.granted) {
        await campusApi.recordConsent(
          snapshot.campus.id,
          "navigation_steps",
          false,
        );
        await saveAppState("navigation_steps_enabled", "false");
        setStepEnabled(false);
        setMessage(
          status.available
            ? "Step permission was denied. Navigation remains available without step tracking."
            : "No step sensor is available. Navigation remains available without step tracking.",
        );
        return;
      }
      await saveAppState("navigation_steps_enabled", "true");
      setStepEnabled(true);
      setMessage(
        "Step tracking is enabled for navigation sessions. You can turn it off here.",
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Step consent or permission could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function disableStepTracking() {
    if (!snapshot || !online) {
      setMessage("Connect to the network to revoke server-side step consent.");
      return;
    }
    setSaving(true);
    try {
      await campusApi.recordConsent(
        snapshot.campus.id,
        "navigation_steps",
        false,
      );
      await saveAppState("navigation_steps_enabled", "false");
      setStepEnabled(false);
      setMessage("Step tracking is off and consent has been revoked.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Step consent could not be revoked.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function setPreference(
    key: keyof typeof preferences,
    value: boolean | number | "normal" | "grayscale" | "sepia",
  ) {
    try {
      await updatePreferences({ [key]: value });
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Accessibility setting could not be saved.",
      );
    }
  }

  const settingButton = (
    label: string,
    active: boolean,
    onPress: () => void,
  ) => (
    <AppButton
      key={label}
      label={`${active ? "On" : "Off"} · ${label}`}
      tone="secondary"
      onPress={onPress}
    />
  );

  return (
    <Screen title="Settings & privacy">
      <AppText variant="title">Accessibility</AppText>
      <AppText>Text size: {Math.round(preferences.fontScale * 100)}%</AppText>
      <View style={styles.row}>
        <AppButton
          label="Text smaller"
          tone="secondary"
          disabled={preferences.fontScale <= 0.9}
          onPress={() =>
            void setPreference(
              "fontScale",
              Math.max(0.9, Number((preferences.fontScale - 0.1).toFixed(1))),
            )
          }
        />
        <AppButton
          label="Text larger"
          tone="secondary"
          disabled={preferences.fontScale >= 1.5}
          onPress={() =>
            void setPreference(
              "fontScale",
              Math.min(1.5, Number((preferences.fontScale + 0.1).toFixed(1))),
            )
          }
        />
      </View>
      {settingButton("High contrast", preferences.highContrast, () =>
        void setPreference("highContrast", !preferences.highContrast),
      )}
      {settingButton("Voice assistance", preferences.voiceAssistance, () =>
        void setPreference("voiceAssistance", !preferences.voiceAssistance),
      )}
      {settingButton("Dyslexia-friendly reading spacing", preferences.dyslexiaFriendly, () =>
        void setPreference("dyslexiaFriendly", !preferences.dyslexiaFriendly),
      )}
      {settingButton("Reading guide", preferences.readingGuide, () =>
        void setPreference("readingGuide", !preferences.readingGuide),
      )}
      {settingButton("Reduced motion", preferences.reducedMotion, () =>
        void setPreference("reducedMotion", !preferences.reducedMotion),
      )}
      {settingButton("Enhanced keyboard focus", preferences.keyboardFocus, () =>
        void setPreference("keyboardFocus", !preferences.keyboardFocus),
      )}
      <AppText>Colour filter: {preferences.colorFilter}</AppText>
      <View style={styles.row}>
        {(["normal", "grayscale", "sepia"] as const).map((filter) => (
          <AppButton
            key={filter}
            label={filter}
            tone={preferences.colorFilter === filter ? "primary" : "secondary"}
            onPress={() => void setPreference("colorFilter", filter)}
          />
        ))}
      </View>
      <AppButton
        label="Reset accessibility settings"
        tone="quiet"
        onPress={() => {
          void updatePreferences({
            fontScale: 1,
            highContrast: false,
            voiceAssistance: false,
            dyslexiaFriendly: false,
            readingGuide: false,
            colorFilter: "normal",
            reducedMotion: false,
            keyboardFocus: true,
          }).catch((error: unknown) =>
            setMessage(
              error instanceof Error
                ? error.message
                : "Accessibility settings could not be reset.",
            ),
          );
        }}
      />

      <AppText variant="title">Step measurement consent</AppText>
      <AppText>
        If enabled, the app reads step-counter updates during navigation and
        stores step deltas. Counts estimate movement only; they do not prove a
        route. Step permission is separate from precise location permission.
      </AppText>
      <AppText variant="caption">
        Sensor status:{" "}
        {permission
          ? permission.available
            ? permission.granted
              ? "available and permitted"
              : "available, permission not granted"
            : "unavailable on this device"
          : "checking"}
      </AppText>
      <AppButton
        label={
          saving
            ? "Saving consent…"
            : stepEnabled
              ? "Turn off navigation step tracking"
              : "I agree; save consent and request step permission"
        }
        disabled={saving || !snapshot || (stepEnabled && !online)}
        onPress={() =>
          void (stepEnabled ? disableStepTracking() : enableStepTracking())
        }
      />
      <AppText variant="title">Precise location</AppText>
      <AppText>
        GPS is unavailable until campus control points are surveyed and the
        local-to-WGS84 transform is configured. No GPS permission is requested
        in this build.
      </AppText>
      {snapshot?.manifest.gps_status ? (
        <AppText>{snapshot.manifest.gps_status}</AppText>
      ) : null}
      {message ? (
        <AppText
          accessibilityLiveRegion="assertive"
          style={{ color: palette.text }}
        >
          {message}
        </AppText>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
