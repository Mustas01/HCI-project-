import { useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as Crypto from "expo-crypto";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { AppButton } from "../../components/AppButton";
import { AppText } from "../../components/AppText";
import { Screen } from "../../components/Screen";
import { useCampus } from "../../app/providers/CampusProvider";
import { useAccessibility } from "../../app/providers/AccessibilityProvider";
import { useNavigationDraft } from "../../app/providers/NavigationDraftProvider";
import type { RootStackParamList } from "../../app/navigation/RootStackParamList";
import { campusApi } from "../../services/api/CampusApi";
import {
  enqueueEvent,
  isEventQueued,
  synchronizePendingEvents,
} from "../../services/offline/EventQueue";
import { getOrCreateValue } from "../../services/offline/database";
import { NavigationController } from "../../services/navigation/NavigationController";
import type { CheckpointScanPayload } from "../../types/api";

type Props = NativeStackScreenProps<RootStackParamList, "QRScanner">;

const checkpointPattern = /^LKU-CP-[0-9]{4}$/;

export function QrScannerScreen({ navigation, route }: Props) {
  const { snapshot } = useCampus();
  const { palette } = useAccessibility();
  const {
    setOriginCheckpointCode,
    setOriginEvidence,
    setOriginScanEventId,
  } = useNavigationDraft();
  const [permission, requestPermission] = useCameraPermissions();
  const [processing, setProcessing] = useState(false);
  const [scanComplete, setScanComplete] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const scanGuard = useRef(false);

  async function handleCode(code: string) {
    if (scanGuard.current || processing || scanComplete) {
      return;
    }
    scanGuard.current = true;
    setProcessing(true);
    try {
      if (!checkpointPattern.test(code)) {
        throw new Error("This QR code is not a valid campus checkpoint ID.");
      }
      if (!snapshot) {
        throw new Error("Campus checkpoint registry is not available.");
      }
      const localCheckpoint = snapshot.manifest.checkpoints.find(
        (feature) => feature.properties.qr_payload === code,
      );
      if (!localCheckpoint) {
        throw new Error("This checkpoint is not in the cached campus registry.");
      }
      const verificationStatus =
        localCheckpoint.properties.verification_status;
      const installationStatus =
        localCheckpoint.properties.installation_status;
      if (
        !snapshot.manifest.dev_unverified_data_enabled &&
        (verificationStatus !== "verified" || installationStatus !== "installed")
      ) {
        throw new Error(
          "This checkpoint is not active in production mode. No position was accepted.",
        );
      }
      if (route.params?.sessionId) {
        const controller = await NavigationController.restore(
          snapshot.manifest,
          route.params.sessionId,
        );
        if (!controller) {
          throw new Error("The saved navigation session could not be restored.");
        }
        const position = await controller.reanchorAtCheckpoint(code);
        await setOriginCheckpointCode(code);
        await setOriginEvidence(
          position.evidenceStatus === "server_verified"
            ? "server_verified"
            : position.evidenceStatus === "dev_unverified"
              ? "dev_unverified"
              : "pending",
        );
        await setOriginScanEventId(null);
        setMessage(
          position.serverVerified
            ? `Server-verified checkpoint at ${position.anchorNodeId}.`
            : "Checkpoint saved as pending or development-only; not server-verified.",
        );
      } else {
        const eventId = Crypto.randomUUID();
        const deviceKey = await getOrCreateValue("device_key", () =>
          Crypto.randomUUID(),
        );
        const payload: CheckpointScanPayload = {
          code,
          event_id: eventId,
          device_key: deviceKey,
          navigation_session_id: null,
          scanned_at: new Date().toISOString(),
        };
        if (!route.params?.sessionId) {
          await enqueueEvent(
            { type: "checkpoint_scan", sessionId: null, payload },
            eventId,
          );
        }
        const syncResult = route.params?.sessionId
          ? null
          : await synchronizePendingEvents(snapshot.campus.id);
        let evidence: "pending" | "server_verified" | "dev_unverified" =
          "pending";
        if (!route.params?.sessionId && !(await isEventQueued(eventId))) {
          const resolved = await campusApi.resolveCheckpoint(code);
          evidence = resolved.server_verified
            ? "server_verified"
            : resolved.dev_mode
              ? "dev_unverified"
              : "pending";
        }
        await setOriginCheckpointCode(code);
        await setOriginEvidence(evidence);
        await setOriginScanEventId(
          route.params?.sessionId ? null : eventId,
        );
        setMessage(
          evidence === "server_verified"
            ? "Checkpoint validated by the server."
            : evidence === "dev_unverified"
              ? "Development-only unverified checkpoint. This is not a verified location."
              : `Scan saved as pending. The server has not verified this location.${
                  syncResult?.errors[0] ? ` Retry detail: ${syncResult.errors[0]}` : ""
                }`,
        );
      }
      setScanComplete(true);
    } catch (scanError) {
      scanGuard.current = false;
      setMessage(
        scanError instanceof Error
          ? scanError.message
          : "Checkpoint scan could not be processed.",
      );
    } finally {
      setProcessing(false);
    }
  }

  if (!permission?.granted) {
    return (
      <Screen title="Camera permission">
        <AppText>
          The camera is used only to read a campus checkpoint ID. It does not
          identify you or prove your identity.
        </AppText>
        <AppButton
          label="Allow camera for QR scanning"
          onPress={() => void requestPermission()}
        />
        {permission?.canAskAgain === false ? (
          <AppText>
            Camera permission is blocked in system settings. You can still
            continue after entering a known checkpoint ID in a future release.
          </AppText>
        ) : null}
      </Screen>
    );
  }

  return (
    <Screen title="Scan campus QR" scroll={false} style={styles.content}>
      <AppText>
        Offline scans are stored as pending and are never shown as server
        verified before validation.
      </AppText>
      {!scanComplete ? (
        <View style={styles.cameraFrame}>
          <CameraView
            style={[StyleSheet.absoluteFill, { backgroundColor: palette.surface }]}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
            onBarcodeScanned={({ data }) => void handleCode(data)}
          />
        </View>
      ) : null}
      {processing ? <AppText>Validating checkpoint…</AppText> : null}
      {message ? (
        <AppText accessibilityLiveRegion="assertive">{message}</AppText>
      ) : null}
      {scanComplete ? (
        <AppButton
          label={route.params?.sessionId ? "Return to navigation" : "Return to map"}
          onPress={() => navigation.goBack()}
        />
      ) : null}
      {!processing && !scanComplete && message ? (
        <AppButton
          label="Scan another code"
          tone="secondary"
          onPress={() => setMessage(null)}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1 },
  cameraFrame: {
    flex: 1,
    minHeight: 300,
    borderRadius: 16,
    overflow: "hidden",
  },
});
