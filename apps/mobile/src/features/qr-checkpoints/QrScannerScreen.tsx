import { useRef, useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { AppButton } from "../../components/AppButton";
import { AppText } from "../../components/AppText";
import { Screen } from "../../components/Screen";
import { useAccessibility } from "../../app/providers/AccessibilityProvider";
import { useNavigationDraft } from "../../app/providers/NavigationDraftProvider";
import type { RootStackParamList } from "../../app/navigation/RootStackParamList";
import { getDemoCheckpoint } from "../../services/campus/CampusDataService";
import { demoCheckpoints } from "@lku/campus-data";

type Props = NativeStackScreenProps<RootStackParamList, "QRScanner">;
const checkpointPattern = /^LKU-CP-[0-9]{4}$/;

export function QrScannerScreen({ navigation }: Props) {
  const { palette } = useAccessibility();
  const {
    setOriginCheckpointCode,
    setOriginEvidence,
    setOriginScanEventId,
    setOriginNodeId,
  } = useNavigationDraft();
  const [permission, requestPermission] = useCameraPermissions();
  const [code, setCode] = useState("");
  const [processing, setProcessing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const scanGuard = useRef(false);

  async function handleCode(rawCode: string) {
    const normalizedCode = rawCode.trim();
    if (scanGuard.current || processing) {
      return;
    }
    scanGuard.current = true;
    setProcessing(true);
    setMessage(null);
    try {
      if (!checkpointPattern.test(normalizedCode)) {
        throw new Error("Enter a checkpoint ID in the form LKU-CP-0007.");
      }
      const checkpoint = getDemoCheckpoint(normalizedCode);
      if (!checkpoint) {
        if (/^LKU-CP-000[1-6]$/.test(normalizedCode)) {
          throw new Error(
            "This legacy checkpoint is not mapped to the real-data network. No position was accepted; its drawing-based node is intentionally unused.",
          );
        }
        throw new Error(
          "This checkpoint ID is not in the demo registry. No position was accepted.",
        );
      }
      const nodeId = checkpoint.properties.linked_node_id;
      if (typeof nodeId !== "string") {
        throw new Error("The demo checkpoint has no linked map anchor.");
      }

      await setOriginCheckpointCode(normalizedCode);
      await setOriginNodeId(nodeId);
      await setOriginEvidence("dev_unverified");
      await setOriginScanEventId(null);
      setCode(normalizedCode);
      setMessage(
        `${normalizedCode} set a demonstration start anchor. This proposed, uninstalled checkpoint is not a verified location.`,
      );
    } catch (scanError) {
      setMessage(
        scanError instanceof Error
          ? scanError.message
          : "Checkpoint could not be resolved.",
      );
    } finally {
      setProcessing(false);
      scanGuard.current = false;
    }
  }

  return (
    <Screen title="Scan demo checkpoint" style={styles.content}>
      <AppText>
        Checkpoint QR codes contain only an ID. The app resolves demo IDs
        locally to data-derived map anchors. Demo checkpoints are proposed and
        not installed; production checkpoint validation is disabled.
      </AppText>
      {permission?.granted ? (
        <View style={styles.cameraFrame}>
          <CameraView
            style={[StyleSheet.absoluteFill, { backgroundColor: palette.surface }]}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
            onBarcodeScanned={({ data }) => void handleCode(data)}
          />
        </View>
      ) : (
        <AppButton
          label={
            permission?.canAskAgain === false
              ? "Camera permission is disabled"
              : "Allow camera for QR scanning"
          }
          tone="secondary"
          disabled={permission?.canAskAgain === false}
          onPress={() => void requestPermission()}
        />
      )}
      <AppText variant="title">Or enter a demo checkpoint ID</AppText>
      <TextInput
        accessibilityLabel="Demo checkpoint ID"
        value={code}
        onChangeText={setCode}
        autoCapitalize="characters"
        autoCorrect={false}
        placeholder="LKU-CP-0007"
        placeholderTextColor={palette.mutedText}
        style={[
          styles.input,
          {
            color: palette.text,
            borderColor: palette.border,
            backgroundColor: palette.surface,
          },
        ]}
      />
      <AppText variant="caption">
        Available demo IDs: {demoCheckpoints.map((item) => item.code).join(", ")}
      </AppText>
      <AppButton
        label={processing ? "Resolving checkpoint…" : "Set demo start point"}
        disabled={processing || !code.trim()}
        onPress={() => void handleCode(code)}
      />
      {message ? (
        <>
          <AppText accessibilityLiveRegion="assertive">{message}</AppText>
          {code && getDemoCheckpoint(code.trim()) ? (
            <AppButton label="Return to map" onPress={() => navigation.goBack()} />
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1 },
  cameraFrame: {
    minHeight: 230,
    borderRadius: 16,
    overflow: "hidden",
  },
  input: {
    minHeight: 50,
    borderWidth: 2,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 17,
  },
});
