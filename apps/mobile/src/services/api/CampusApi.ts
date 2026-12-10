import Constants from "expo-constants";

import type {
  CampusSummary,
  CheckpointResponse,
  CheckpointScanPayload,
  LocationResult,
  MapManifest,
  NavigationCreatePayload,
  NavigationSessionResponse,
  StepEventPayload,
} from "../../types/api";
import {
  getAuthProvider,
  type AuthProvider,
} from "../auth/AuthProvider";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export class CampusApi {
  private readonly baseUrl: string;

  constructor(private readonly authProvider: AuthProvider) {
    const configured = Constants.expoConfig?.extra?.apiBaseUrl;
    this.baseUrl =
      typeof configured === "string" ? configured.replace(/\/$/, "") : "";
    if (!this.baseUrl) {
      throw new Error("EXPO_PUBLIC_API_URL must configure the campus API.");
    }
  }

  listCampuses(): Promise<CampusSummary[]> {
    return this.request("/campus");
  }

  getMapManifest(campusId: string): Promise<MapManifest> {
    return this.request(`/campuses/${encodeURIComponent(campusId)}/map`);
  }

  searchLocations(
    campusId: string,
    query: string,
  ): Promise<LocationResult[]> {
    const params = new URLSearchParams({ q: query, limit: "100" });
    return this.request(
      `/campuses/${encodeURIComponent(campusId)}/locations?${params}`,
    );
  }

  createNavigationSession(
    campusId: string,
    payload: NavigationCreatePayload,
  ): Promise<NavigationSessionResponse> {
    return this.request("/navigation/sessions", {
      method: "POST",
      campusId,
      body: payload,
    });
  }

  resolveCheckpoint(code: string): Promise<{
    code: string;
    node_id: string;
    server_verified: boolean;
    dev_mode: boolean;
    verification_status: string;
  }> {
    return this.request(`/checkpoints/${encodeURIComponent(code)}`);
  }

  scanCheckpoint(
    campusId: string,
    payload: CheckpointScanPayload,
  ): Promise<CheckpointResponse> {
    return this.request("/checkpoints/scan", {
      method: "POST",
      campusId,
      body: payload,
    });
  }

  submitStepEvent(
    campusId: string,
    sessionId: string,
    payload: StepEventPayload,
  ): Promise<{ event_id: string; duplicate: boolean; total_steps: number }> {
    return this.request(`/navigation/sessions/${sessionId}/steps`, {
      method: "POST",
      campusId,
      body: payload,
    });
  }

  completeNavigation(
    campusId: string,
    sessionId: string,
    payload: {
      method: "user_confirmed" | "qr_verified";
      confidence: number | null;
      metadata: Record<string, unknown>;
    },
  ): Promise<{ id: string; status: string }> {
    return this.request(`/navigation/sessions/${sessionId}/complete`, {
      method: "POST",
      campusId,
      body: payload,
    });
  }

  startActivitySession(
    campusId: string,
    consentRecordId: string,
    clientSessionId: string,
  ): Promise<{ id: string; status: string; campus_id: string }> {
    return this.request("/activity/sessions", {
      method: "POST",
      campusId,
      body: {
        campus_id: campusId,
        consent_record_id: consentRecordId,
        client_session_id: clientSessionId,
      },
    });
  }

  submitActivityStepEvent(
    campusId: string,
    sessionId: string,
    payload: StepEventPayload,
  ): Promise<{ event_id: string; duplicate: boolean }> {
    return this.request(`/activity/sessions/${sessionId}/steps`, {
      method: "POST",
      campusId,
      body: payload,
    });
  }

  finishActivitySession(
    campusId: string,
    sessionId: string,
  ): Promise<{ id: string; status: string; total_steps: number }> {
    return this.request(`/activity/sessions/${sessionId}/complete`, {
      method: "POST",
      campusId,
      body: {},
    });
  }

  getNavigationHistory(campusId: string): Promise<Array<Record<string, unknown>>> {
    return this.request("/navigation/history?limit=50", { campusId });
  }

  getActivityHistory(campusId: string): Promise<Array<Record<string, unknown>>> {
    return this.request("/activity/history?limit=50", { campusId });
  }

  getNavigationSession(
    campusId: string,
    sessionId: string,
  ): Promise<{ id: string; status: string }> {
    return this.request(`/navigation/sessions/${sessionId}`, { campusId });
  }

  recordConsent(
    campusId: string,
    scope: "navigation_steps" | "precise_location" | "on_campus_activity",
    granted: boolean,
  ): Promise<{ id: string; scope: string; granted: boolean }> {
    return this.request("/consent", {
      method: "POST",
      campusId,
      body: {
        scope,
        consent_version: "2026-01",
        granted,
        capture_method: "mobile_settings",
      },
    });
  }

  private async request<T>(
    path: string,
    options: {
      method?: "GET" | "POST" | "PATCH";
      campusId?: string;
      body?: unknown;
    } = {},
  ): Promise<T> {
    const headers: Record<string, string> = {
      Accept: "application/json",
    };
    if (options.body !== undefined) {
      headers["Content-Type"] = "application/json";
    }
    if (options.campusId) {
      Object.assign(headers, await this.authProvider.headers(options.campusId));
    }
    const response = await fetch(`${this.baseUrl}${path}`, {
      method: options.method ?? "GET",
      headers,
      ...(options.body === undefined
        ? {}
        : { body: JSON.stringify(options.body) }),
    });
    const text = await response.text();
    const payload: unknown = text ? JSON.parse(text) : null;
    if (!response.ok) {
      const message =
        typeof payload === "object" &&
        payload !== null &&
        "detail" in payload &&
        typeof payload.detail === "string"
          ? payload.detail
          : `Campus API request failed (${response.status}).`;
      throw new ApiError(message, response.status);
    }
    return payload as T;
  }
}

export const campusApi = new CampusApi(
  getAuthProvider(),
);
