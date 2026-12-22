import NetInfo from "@react-native-community/netinfo";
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
  pendingEventCount,
} from "../../services/offline/EventQueue";
import {
  loadCampusSnapshot,
  type CampusSnapshot,
} from "../../services/campus/CampusDataService";
import { synchronizePendingEvents } from "../../services/offline/EventQueue";
import { routingValidationReport } from "@lku/campus-data";

type CampusContextValue = {
  snapshot: CampusSnapshot | null;
  loading: boolean;
  error: string | null;
  online: boolean;
  pendingEvents: number;
  lastSyncError: string | null;
  refresh(): Promise<void>;
  refreshPendingEvents(): Promise<void>;
  synchronize(): Promise<void>;
};

const CampusContext = createContext<CampusContextValue | null>(null);

export function CampusProvider({ children }: PropsWithChildren) {
  const [snapshot, setSnapshot] = useState<CampusSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [online, setOnline] = useState(false);
  const [pendingEvents, setPendingEvents] = useState(0);
  const [lastSyncError, setLastSyncError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const next = await loadCampusSnapshot();
      setSnapshot(next);
      setError(null);
    } catch (loadError) {
      const message =
        loadError instanceof Error
          ? loadError.message
          : "Campus data could not be loaded.";
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  const synchronize = useCallback(async () => {
    if (!snapshot) {
      return;
    }
    const result = await synchronizePendingEvents(snapshot.campus.id);
    setPendingEvents(result.pending);
    setLastSyncError(result.errors[0] ?? null);
  }, [snapshot]);

  const refreshPendingEvents = useCallback(async () => {
    try {
      setPendingEvents(await pendingEventCount());
    } catch (countError) {
      const message =
        countError instanceof Error
          ? countError.message
          : "Pending event queue could not be read.";
      setLastSyncError(message);
      throw countError;
    }
  }, []);

  useEffect(() => {
    void refresh();
    if (__DEV__) {
      console.info("Campus routing startup validation", routingValidationReport());
    }
  }, [refresh]);

  useEffect(() => {
    let active = true;
    void pendingEventCount()
      .then((count) => {
        if (active) {
          setPendingEvents(count);
        }
      })
      .catch((countError: unknown) => {
        if (active) {
          setLastSyncError(
            countError instanceof Error
              ? countError.message
              : "Pending event queue could not be read.",
          );
        }
      });
    void NetInfo.fetch().then((state) => {
      if (active) {
        setOnline(state.isConnected === true);
      }
    });
    const unsubscribe = NetInfo.addEventListener((state) => {
      const connected = state.isConnected === true;
      setOnline(connected);
      if (connected && snapshot) {
        void synchronize().catch((syncError: unknown) => {
          setLastSyncError(
            syncError instanceof Error
              ? syncError.message
              : "Queued events could not be synchronized.",
          );
        });
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [snapshot, synchronize]);

  useEffect(() => {
    if (online && snapshot?.offline) {
      void refresh();
    } else if (online && snapshot) {
      void synchronize().catch((syncError: unknown) => {
        setLastSyncError(
          syncError instanceof Error
            ? syncError.message
            : "Queued events could not be synchronized.",
        );
      });
    }
  }, [online, snapshot, refresh, synchronize]);

  const value = useMemo(
    () => ({
      snapshot,
      loading,
      error,
      online,
      pendingEvents,
      lastSyncError,
      refresh,
      refreshPendingEvents,
      synchronize,
    }),
    [
      snapshot,
      loading,
      error,
      online,
      pendingEvents,
      lastSyncError,
      refresh,
      refreshPendingEvents,
      synchronize,
    ],
  );
  return (
    <CampusContext.Provider value={value}>{children}</CampusContext.Provider>
  );
}

export function useCampus(): CampusContextValue {
  const context = useContext(CampusContext);
  if (!context) {
    throw new Error("useCampus must be used within CampusProvider.");
  }
  return context;
}
