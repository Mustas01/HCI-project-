import { useEffect, useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { AppText } from "../../components/AppText";
import { Screen } from "../../components/Screen";
import { useCampus } from "../../app/providers/CampusProvider";
import { useAccessibility } from "../../app/providers/AccessibilityProvider";
import type { RootStackParamList } from "../../app/navigation/RootStackParamList";
import {
  searchCampusLocations,
} from "../../services/campus/CampusDataService";
import type { LocationResult } from "../../types/api";

type Props = NativeStackScreenProps<RootStackParamList, "Search">;

export function SearchScreen(_props: Props) {
  const { snapshot, online } = useCampus();
  const { palette } = useAccessibility();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<LocationResult[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!snapshot) {
      return;
    }
    let active = true;
    setLoading(true);
    const timer = setTimeout(() => {
      void searchCampusLocations(snapshot.campus.id, query, online)
        .then((locations) => {
          if (active) {
            setResults(locations);
            setError(null);
          }
        })
        .catch((searchError: unknown) => {
          if (active) {
            setError(
              searchError instanceof Error
                ? searchError.message
                : "Location search failed.",
            );
            setResults([]);
          }
        })
        .finally(() => {
          if (active) {
            setLoading(false);
          }
        });
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [snapshot, query, online]);

  return (
    <Screen title="Search campus locations">
      <AppText>
        Search the supplied building, facility and legend data. Locations
        without a surveyed entrance or graph link cannot be routed to yet.
      </AppText>
      <TextInput
        accessibilityLabel="Search campus locations"
        accessibilityHint="Searches mapped names and facilities"
        value={query}
        onChangeText={setQuery}
        placeholder="Search a place"
        placeholderTextColor={palette.mutedText as string}
        returnKeyType="search"
        style={[
          styles.input,
          {
            color: palette.text as string,
            borderColor: palette.border as string,
            backgroundColor: palette.surface as string,
          },
        ]}
      />
      {loading ? <AppText>Searching…</AppText> : null}
      {error ? <AppText accessibilityLiveRegion="polite">{error}</AppText> : null}
      {results.map((location) => (
        <View
          key={location.id}
          style={[styles.result, { borderColor: palette.border as string }]}
        >
          <AppText style={styles.name}>{location.name || location.id}</AppText>
          <AppText variant="caption">
            {location.category} · {location.verification_status}
          </AppText>
          <AppText variant="caption">
            {location.routable
              ? "Route available"
              : location.route_status === "not_mapped_yet"
                ? "Not mapped yet"
                : "No verified entrance or graph link; route unavailable"}
          </AppText>
        </View>
      ))}
      {!loading && !error && !results.length ? (
        <AppText>No matching source locations were found.</AppText>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: 50,
    borderWidth: 2,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 17,
  },
  result: { borderWidth: 1, borderRadius: 12, padding: 14, gap: 4 },
  name: { fontWeight: "700" },
});
