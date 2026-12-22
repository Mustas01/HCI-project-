import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AccessibilityProvider } from "./src/app/providers/AccessibilityProvider";
import { CampusProvider } from "./src/app/providers/CampusProvider";
import { NavigationDraftProvider } from "./src/app/providers/NavigationDraftProvider";
import { AppNavigator } from "./src/app/navigation/AppNavigator";
import { useAccessibility } from "./src/app/providers/AccessibilityProvider";

function Application() {
  const { preferences } = useAccessibility();
  return (
    <>
      <StatusBar
        style={preferences.highContrast ? "light" : "dark"}
      />
      <AppNavigator />
    </>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AccessibilityProvider>
        <CampusProvider>
          <NavigationDraftProvider>
            <Application />
          </NavigationDraftProvider>
        </CampusProvider>
      </AccessibilityProvider>
    </SafeAreaProvider>
  );
}
