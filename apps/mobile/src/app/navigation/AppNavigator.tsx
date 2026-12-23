import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { NavigationContainer } from "@react-navigation/native";
import { Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAccessibility } from "../providers/AccessibilityProvider";
import { ActivityScreen } from "../../features/activity-mode/ActivityScreen";
import { HistoryScreen } from "../../features/history/HistoryScreen";
import { HomeScreen } from "../../features/campus-map/HomeScreen";
import { Proof3DScreen } from "../../features/campus-map/Proof3DScreen";
import { SearchScreen } from "../../features/destination-search/SearchScreen";
import { LocationDetailsScreen } from "../../features/destination-search/LocationDetailsScreen";
import { DemoNavigationScreen } from "../../features/navigation-sessions/DemoNavigationScreen";
import { NavigationScreen } from "../../features/navigation-sessions/NavigationScreen";
import { RoutePreviewScreen } from "../../features/navigation-sessions/RoutePreviewScreen";
import { SessionSummaryScreen } from "../../features/navigation-sessions/SessionSummaryScreen";
import { QrScannerScreen } from "../../features/qr-checkpoints/QrScannerScreen";
import { SettingsScreen } from "../../features/settings/SettingsScreen";
import { ComponentPreviewScreen } from "../../features/settings/ComponentPreviewScreen";
import { WelcomeScreen } from "../../features/authentication/WelcomeScreen";
import type { RootStackParamList } from "./RootStackParamList";

const Stack = createNativeStackNavigator<RootStackParamList>();

export function AppNavigator() {
  const { preferences, palette } = useAccessibility();
  const initialRouteName =
    Platform.OS === "web" &&
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).has("proof3d")
      ? "Proof3D"
      : "Welcome";
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.background }}>
      <NavigationContainer>
        <Stack.Navigator
          initialRouteName={initialRouteName}
          screenOptions={{
            headerStyle: { backgroundColor: palette.surface },
            headerTintColor: palette.text,
            headerTitleStyle: { fontWeight: "700" },
            animation: preferences.reducedMotion ? "none" : "default",
          }}
        >
          <Stack.Screen
            name="Welcome"
            component={WelcomeScreen}
            options={{ title: "Welcome", headerShown: false }}
          />
          <Stack.Screen
            name="Proof3D"
            component={Proof3DScreen}
            options={{ title: "3D building proof", headerShown: false }}
          />
          <Stack.Screen
            name="Home"
            component={HomeScreen}
            options={{ title: "Campus home" }}
          />
          <Stack.Screen
            name="Search"
            component={SearchScreen}
            options={{ title: "Find a place" }}
          />
          <Stack.Screen
            name="LocationDetails"
            component={LocationDetailsScreen}
            options={{ title: "Location details" }}
          />
          <Stack.Screen
            name="DemoNavigation"
            component={DemoNavigationScreen}
            options={{ title: "Estimated navigation" }}
          />
          <Stack.Screen
            name="QRScanner"
            component={QrScannerScreen}
            options={{ title: "Campus checkpoint" }}
          />
          <Stack.Screen
            name="RoutePreview"
            component={RoutePreviewScreen}
            options={{ title: "Route preview" }}
          />
          <Stack.Screen
            name="Navigation"
            component={NavigationScreen}
            options={{ title: "Active navigation" }}
          />
          <Stack.Screen
            name="Summary"
            component={SessionSummaryScreen}
            options={{ title: "Session summary" }}
          />
          <Stack.Screen
            name="Activity"
            component={ActivityScreen}
            options={{ title: "Activity mode" }}
          />
          <Stack.Screen
            name="History"
            component={HistoryScreen}
            options={{ title: "History" }}
          />
          <Stack.Screen
            name="Settings"
            component={SettingsScreen}
            options={{ title: "Settings & privacy" }}
          />
          <Stack.Screen
            name="ComponentPreview"
            component={ComponentPreviewScreen}
            options={{ title: "Component preview" }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaView>
  );
}
