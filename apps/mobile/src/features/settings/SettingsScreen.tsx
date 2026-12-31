import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { AppButton } from "../../components/AppButton";
import { AppText } from "../../components/AppText";
import { Screen } from "../../components/Screen";
import { useAccessibility } from "../../app/providers/AccessibilityProvider";
import type { RootStackParamList } from "../../app/navigation/RootStackParamList";
import { readAppState, saveAppState } from "../../services/offline/database";
import {
  stepSensorService,
  type StepPermissionStatus,
} from "../../services/sensors/StepSensorService";

type Props = NativeStackScreenProps<RootStackParamList, "Settings">;

export function SettingsScreen({ navigation }: Props) {
  const { preferences, updatePreferences, palette } = useAccessibility();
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

  async function toggleStepTracking() {
    setSaving(true);
    setMessage(null);
    try {
      if (stepEnabled) {
        await saveAppState("navigation_steps_consent", "false");
        await saveAppState("navigation_steps_enabled", "false");
        setStepEnabled(false);
        setMessage("Step counting is off. No step stream will be started.");
        return;
      }

      await saveAppState("navigation_steps_consent", "true");
      const status = await stepSensorService.requestPermission();
      setPermission(status);
      if (!status.available || !status.granted) {
        await saveAppState("navigation_steps_consent", "false");
        await saveAppState("navigation_steps_enabled", "false");
        setStepEnabled(false);
        setMessage(
          status.available
            ? "Step permission was not granted. Step counting remains off."
            : "No step sensor is available. Step counting remains off.",
        );
        return;
      }
      await saveAppState("navigation_steps_enabled", "true");
      setStepEnabled(true);
      setMessage(
        "Step counting is enabled by your choice. It estimates movement only and never proves a route.",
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

  async function setPreference(
    updates: Parameters<typeof updatePreferences>[0],
  ) {
    try {
      await updatePreferences(updates);
      setMessage(null);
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
    <Screen title="Settings & accessibility">
      <AppText variant="title">Accessibility</AppText>
      <AppText>Text size: {Math.round(preferences.fontScale * 100)}%</AppText>
      <View style={styles.row}>
        <AppButton
          label="Text smaller"
          tone="secondary"
          disabled={preferences.fontScale <= 0.9}
          onPress={() =>
            void setPreference({
              fontScale: Math.max(
                0.9,
                Number((preferences.fontScale - 0.1).toFixed(1)),
              ),
            })
          }
        />
        <AppButton
          label="Text larger"
          tone="secondary"
          disabled={preferences.fontScale >= 1.5}
          onPress={() =>
            void setPreference({
              fontScale: Math.min(
                1.5,
                Number((preferences.fontScale + 0.1).toFixed(1)),
              ),
            })
          }
        />
      </View>
      {settingButton("High contrast", preferences.highContrast, () =>
        void setPreference({ highContrast: !preferences.highContrast }),
      )}
      {settingButton("Dark mode", preferences.darkMode, () =>
        void setPreference({ darkMode: !preferences.darkMode }),
      )}
      {settingButton("Voice assistance", preferences.voiceAssistance, () =>
        void setPreference({ voiceAssistance: !preferences.voiceAssistance }),
      )}
      <AppText>
        Voice speed: {preferences.speechRate.toFixed(1)}×
      </AppText>
      <View style={styles.row}>
        {[0.7, 1, 1.3, 1.6].map((rate) => (
          <AppButton
            key={rate}
            label={`${rate.toFixed(1)}×`}
            tone={preferences.speechRate === rate ? "primary" : "secondary"}
            onPress={() => void setPreference({ speechRate: rate })}
          />
        ))}
      </View>
      {settingButton(
        "Dyslexia-friendly reading spacing",
        preferences.dyslexiaFriendly,
        () =>
          void setPreference({
            dyslexiaFriendly: !preferences.dyslexiaFriendly,
          }),
      )}
      {settingButton("Reading guide", preferences.readingGuide, () =>
        void setPreference({ readingGuide: !preferences.readingGuide }),
      )}
      {settingButton("Reduced motion", preferences.reducedMotion, () =>
        void setPreference({ reducedMotion: !preferences.reducedMotion }),
      )}
      {settingButton("Enhanced keyboard focus", preferences.keyboardFocus, () =>
        void setPreference({ keyboardFocus: !preferences.keyboardFocus }),
      )}
      <AppText>Colour filter: {preferences.colorFilter}</AppText>
      <View style={styles.row}>
        {(["normal", "grayscale", "sepia"] as const).map((filter) => (
          <AppButton
            key={filter}
            label={filter}
            tone={preferences.colorFilter === filter ? "primary" : "secondary"}
            onPress={() => void setPreference({ colorFilter: filter })}
          />
        ))}
      </View>
      <AppButton
        label="Reset accessibility settings"
        tone="quiet"
        onPress={() =>
          void setPreference({
            fontScale: 1,
            highContrast: false,
            darkMode: false,
            voiceAssistance: false,
            speechRate: 1,
            dyslexiaFriendly: false,
            readingGuide: false,
            colorFilter: "normal",
            reducedMotion: false,
            keyboardFocus: true,
          })
        }
      />
      {__DEV__ ? (
        <AppButton
          label="Open component preview"
          tone="quiet"
          onPress={() => navigation.navigate("ComponentPreview")}
        />
      ) : null}

      <AppText variant="title">Optional step counting</AppText>
      <AppText>
        Step measurement is separate from route location and progress. Step
        counts estimate movement only; they do not prove a walked route.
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
            ? "Saving…"
            : stepEnabled
              ? "Turn off step counting"
              : "Opt in and request step permission"
        }
        disabled={saving}
        onPress={() => void toggleStepTracking()}
      />
      <AppText variant="title">Precise location</AppText>
      <AppText>
        Live GPS is requested only after you start navigation. The campus
        network remains estimated and is not field-verified; GPS snapping is
        used only for an estimated route.
      </AppText>
      <AppText variant="title">About the map</AppText>
      <AppText>
        Map data is estimated and not yet field-verified. The walking network
        and doors are hand-drawn; routes are estimates and indoor directions
        are not available.
      </AppText>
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
