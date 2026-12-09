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
import {
  defaultAccessibilityPreferences,
  paletteFor,
  type AccessibilityPreferences,
  type AppPalette,
} from "../../theme/accessibility";

type AccessibilityContextValue = {
  preferences: AccessibilityPreferences;
  palette: AppPalette;
  loading: boolean;
  storageError: string | null;
  updatePreferences(
    updates: Partial<AccessibilityPreferences>,
  ): Promise<void>;
};

const AccessibilityContext =
  createContext<AccessibilityContextValue | null>(null);

export function AccessibilityProvider({ children }: PropsWithChildren) {
  const [preferences, setPreferences] = useState(
    defaultAccessibilityPreferences,
  );
  const [loading, setLoading] = useState(true);
  const [storageError, setStorageError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void readAppState("accessibility_preferences")
      .then((saved) => {
        if (saved && active) {
          setPreferences({
            ...defaultAccessibilityPreferences,
            ...(JSON.parse(saved) as Partial<AccessibilityPreferences>),
          });
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setStorageError(
            error instanceof Error
              ? error.message
              : "Accessibility preferences could not be loaded.",
          );
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const updatePreferences = useCallback(
    async (updates: Partial<AccessibilityPreferences>) => {
      const next = { ...preferences, ...updates };
      setPreferences(next);
      try {
        await saveAppState("accessibility_preferences", JSON.stringify(next));
        setStorageError(null);
      } catch (error) {
        setStorageError(
          error instanceof Error
            ? error.message
            : "Accessibility preferences could not be saved.",
        );
        throw error;
      }
    },
    [preferences],
  );

  const value = useMemo(
    () => ({
      preferences,
      palette: paletteFor(preferences),
      loading,
      storageError,
      updatePreferences,
    }),
    [preferences, loading, storageError, updatePreferences],
  );
  return (
    <AccessibilityContext.Provider value={value}>
      {children}
    </AccessibilityContext.Provider>
  );
}

export function useAccessibility(): AccessibilityContextValue {
  const context = useContext(AccessibilityContext);
  if (!context) {
    throw new Error(
      "useAccessibility must be used within AccessibilityProvider.",
    );
  }
  return context;
}
