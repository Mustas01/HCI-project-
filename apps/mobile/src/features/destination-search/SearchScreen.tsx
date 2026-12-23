import { useEffect, useState } from "react";
import { Pressable, StyleSheet } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { AppText } from "../../components/AppText";
import { Screen } from "../../components/Screen";
import { SearchPill, BottomSheet } from "../../components/ui/UiComponents";
import { useCampus } from "../../app/providers/CampusProvider";
import { useAccessibility } from "../../app/providers/AccessibilityProvider";
import type { RootStackParamList } from "../../app/navigation/RootStackParamList";
import {
  searchCampusLocations,
} from "../../services/campus/CampusDataService";
import type { LocationResult } from "../../types/api";

type Props = NativeStackScreenProps<RootStackParamList, "Search">;

export function SearchScreen({ navigation }: Props) {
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
    <Screen title="Choose destination" scroll={false} style={styles.content}>
      <SearchPill
        value={query}
        onChangeText={setQuery}
        placeholder="Search a place"
      />
      <BottomSheet style={styles.sheet}>
        <AppText variant="caption">
          {loading ? "Searching…" : "Buildings and rooms"}
        </AppText>
        {error ? <AppText accessibilityLiveRegion="polite">{error}</AppText> : null}
        {results.map((location) => (
          <Pressable
            key={location.id}
            accessibilityRole="button"
            accessibilityLabel={`${location.name}, ${location.category}. ${
              location.routable ? "Estimated route available." : "No mapped route."
            }`}
            onPress={() =>
              navigation.navigate("LocationDetails", { locationId: location.id })
            }
            style={[styles.result, { borderColor: palette.border as string }]}
          >
            <AppText style={styles.name}>{location.name || location.id}</AppText>
            <AppText variant="caption">
              {location.category} · {location.verification_status}
            </AppText>
          </Pressable>
        ))}
        {!loading && !error && !results.length ? (
          <AppText>No match. Try a block letter or room name.</AppText>
        ) : null}
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 12 },
  sheet: { flex: 1 },
  result: { borderWidth: 1, borderRadius: 12, padding: 14, gap: 4 },
  name: { fontWeight: "700" },
});
