import type { ExpoConfig, ConfigContext } from "expo/config";

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: config.name ?? "Limkokwing Smart Campus",
  slug: config.slug ?? "limkokwing-smart-campus",
  extra: {
    ...config.extra,
    apiBaseUrl:
      process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:8000/api/v1",
    authProvider: process.env.EXPO_PUBLIC_AUTH_PROVIDER ?? "unconfigured",
  },
});
