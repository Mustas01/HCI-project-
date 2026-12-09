import Constants from "expo-constants";
import * as Crypto from "expo-crypto";

import { getOrCreateValue } from "../offline/database";

export interface AuthProvider {
  headers(campusId?: string): Promise<Record<string, string>>;
  readonly accountType: "guest" | "student" | "staff" | "unconfigured";
}

export class DevelopmentGuestAuthProvider implements AuthProvider {
  readonly accountType = "guest" as const;

  async headers(campusId?: string): Promise<Record<string, string>> {
    const userId = await getOrCreateValue("dev_user_id", () =>
      Crypto.randomUUID(),
    );
    return {
      "X-User-Id": userId,
      "X-User-Roles": "guest",
      ...(campusId ? { "X-Campus-Ids": campusId } : {}),
    };
  }
}

export class UnconfiguredAuthProvider implements AuthProvider {
  readonly accountType = "unconfigured" as const;

  async headers(): Promise<Record<string, string>> {
    throw new Error(
      "Account sign-in is unavailable until an identity provider is configured.",
    );
  }
}

export function getAuthProvider(): AuthProvider {
  const providerName = Constants.expoConfig?.extra?.authProvider;
  if (providerName === "development") {
    return new DevelopmentGuestAuthProvider();
  }
  return new UnconfiguredAuthProvider();
}
