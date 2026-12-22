import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from "react";

import {
  readAppState,
  saveAppState,
} from "../../services/offline/database";

type NavigationDraftContextValue = {
  originCheckpointCode: string | null;
  originNodeId: string | null;
  originEvidence: "pending" | "server_verified" | "dev_unverified" | null;
  originScanEventId: string | null;
  setOriginCheckpointCode(code: string | null): Promise<void>;
  setOriginNodeId(nodeId: string | null): Promise<void>;
  setOriginEvidence(
    evidence: "pending" | "server_verified" | "dev_unverified" | null,
  ): Promise<void>;
  setOriginScanEventId(eventId: string | null): Promise<void>;
};

const NavigationDraftContext =
  createContext<NavigationDraftContextValue | null>(null);

export function NavigationDraftProvider({ children }: PropsWithChildren) {
  const [originCheckpointCode, setOrigin] = useState<string | null>(null);
  const [originNodeId, setOriginNodeIdState] = useState<string | null>(null);
  const [originEvidence, setOriginEvidenceState] = useState<
    "pending" | "server_verified" | "dev_unverified" | null
  >(null);
  const [originScanEventId, setOriginScanEventIdState] = useState<string | null>(
    null,
  );

  useEffect(() => {
    let active = true;
    void readAppState("navigation_origin_checkpoint")
      .then((code) => {
        if (active) {
          setOrigin(code);
        }
      })
      .then(async () => {
        const evidence = await readAppState("navigation_origin_evidence");
        const eventId = await readAppState("navigation_origin_event_id");
        const nodeId = await readAppState("navigation_origin_node_id");
        if (
          active &&
          (evidence === "pending" ||
            evidence === "server_verified" ||
            evidence === "dev_unverified")
        ) {
          setOriginEvidenceState(evidence);
        }
        if (active) {
          setOriginScanEventIdState(eventId || null);
          setOriginNodeIdState(nodeId || null);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setOrigin(null);
          setOriginEvidenceState(null);
          console.error("Could not restore the pending checkpoint:", error);
        }
      });
    return () => {
      active = false;
    };
  }, []);
  const setOriginNodeId = useCallback(async (nodeId: string | null) => {
    setOriginNodeIdState(nodeId);
    await saveAppState("navigation_origin_node_id", nodeId ?? "");
  }, []);

  const setOriginCheckpointCode = useCallback(async (code: string | null) => {
    setOrigin(code);
    if (code) {
      await saveAppState("navigation_origin_checkpoint", code);
    } else {
      await saveAppState("navigation_origin_checkpoint", "");
    }
  }, []);
  const setOriginEvidence = useCallback(
    async (
      evidence: "pending" | "server_verified" | "dev_unverified" | null,
    ) => {
      setOriginEvidenceState(evidence);
      await saveAppState("navigation_origin_evidence", evidence ?? "");
    },
    [],
  );
  const setOriginScanEventId = useCallback(async (eventId: string | null) => {
    setOriginScanEventIdState(eventId);
    await saveAppState("navigation_origin_event_id", eventId ?? "");
  }, []);
  const value = useMemo(
    () => ({
      originCheckpointCode,
      originNodeId,
      originEvidence,
      originScanEventId,
      setOriginCheckpointCode,
      setOriginNodeId,
      setOriginEvidence,
      setOriginScanEventId,
    }),
    [
      originCheckpointCode,
      originNodeId,
      originEvidence,
      originScanEventId,
      setOriginCheckpointCode,
      setOriginNodeId,
      setOriginEvidence,
      setOriginScanEventId,
    ],
  );
  return (
    <NavigationDraftContext.Provider value={value}>
      {children}
    </NavigationDraftContext.Provider>
  );
}

export function useNavigationDraft(): NavigationDraftContextValue {
  const context = useContext(NavigationDraftContext);
  if (!context) {
    throw new Error(
      "useNavigationDraft must be used within NavigationDraftProvider.",
    );
  }
  return context;
}
