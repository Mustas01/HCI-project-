export const colors = {
  light: {
    brandBlue: "#1456D6",
    routeBlue: "#2F6FED",
    brandTint: "#E6EEFD",
    ink: "#101828",
    body: "#344054",
    secondary: "#667085",
    line: "#E4E7EC",
    surface: "#FFFFFF",
    appBackground: "#F5F7FA",
    success: "#12A150",
    arrivalStart: "#0B3D2E",
    arrivalEnd: "#0F6B4B",
    danger: "#D92D20",
    warningText: "#B54708",
    warningSurface: "#FEF0C7",
    mapGround: "#EEF2EC",
    mapGrass: "#D9ECD2",
    mapPaved: "#E6E8EB",
    buildingRoof: "#F2F3F5",
    buildingWalls: "#D0D5DD",
    destinationBuilding: "#CFE0FF",
    completedRoute: "#98A2B3",
  },
  dark: {
    brandBlue: "#5B9BFF",
    routeBlue: "#5B9BFF",
    brandTint: "#1D355C",
    ink: "#F2F4F7",
    body: "#D0D5DD",
    secondary: "#98A2B3",
    line: "#344054",
    surface: "#151E2E",
    appBackground: "#0B1220",
    success: "#32D583",
    arrivalStart: "#0B3D2E",
    arrivalEnd: "#0F6B4B",
    danger: "#F97066",
    warningText: "#FEDF89",
    warningSurface: "#5A3A05",
    mapGround: "#1D2738",
    mapGrass: "#263A30",
    mapPaved: "#344054",
    buildingRoof: "#2A3548",
    buildingWalls: "#1D2738",
    destinationBuilding: "#365B95",
    completedRoute: "#98A2B3",
  },
} as const;

export const typography = {
  fontFamily: "System",
  sizes: {
    xs: 12,
    sm: 14,
    md: 16,
    lg: 20,
    xl: 24,
    xxl: 28,
    display: 34,
  },
  weights: {
    regular: "400",
    semibold: "600",
    bold: "700",
  } as const,
} as const;

export const spacing = {
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  6: 24,
  8: 32,
} as const;

export const radii = {
  chip: 12,
  card: 16,
  sheet: 24,
  pill: 999,
  circle: 999,
} as const;

export const shadow = {
  elevation: 4,
  shadowColor: "#101828",
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.12,
  shadowRadius: 16,
} as const;
