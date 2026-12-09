export type CampusFeature = {
  type: string;
  properties: Record<string, unknown>;
  geometry: {
    type: string;
    coordinates: unknown;
  } | null;
};

export type Campus = {
  id: string;
  code: string;
  name: string;
  status: string;
  coordinate_space: "LOCAL_DRAWING_METRES";
};

export type MapManifest = {
  map_version: string;
  map_version_id: string;
  map_status: string;
  coordinate_space: "LOCAL_DRAWING_METRES";
  georeferenced: boolean;
  gps_status: string;
  contains_unverified_data: boolean;
  buildings: CampusFeature[];
  facilities: CampusFeature[];
  legend_items: CampusFeature[];
  checkpoints: CampusFeature[];
  network_nodes: CampusFeature[];
  network_edges: CampusFeature[];
};

export type Location = {
  id: string;
  name: string;
  category: string;
  source_layer: string;
  mapped: boolean;
  routable: boolean;
  route_status: string;
  verification_status: string;
  geometry_source: string | null;
};

export type Checkpoint = {
  id: string;
  code: string;
  name: string;
  node_id: string | null;
  verification_status: string;
  installation_status: string;
  geometry_source: string | null;
  confidence: string | null;
};

export type DataIssue = {
  code: string;
  severity: string;
  message: string;
  count?: number;
};

export type AuditRecord = {
  id: string;
  actor_profile_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  after_data: Record<string, unknown> | null;
  created_at: string;
};

export type MapWorkflow = {
  campus_id: string;
  map_version_id: string;
  map_version: string;
  status: "draft" | "review" | "published";
  published_at: string | null;
  publish_blockers: string[];
};

type AdminAuthProvider = {
  headers(campusId?: string): HeadersInit;
};

class DevelopmentAdminAuthProvider implements AdminAuthProvider {
  headers(campusId?: string): HeadersInit {
    const userId = import.meta.env.VITE_ADMIN_USER_ID?.trim();
    const roles = import.meta.env.VITE_ADMIN_ROLES?.trim();
    if (!userId || !roles) {
      throw new Error(
        "Set VITE_ADMIN_USER_ID and VITE_ADMIN_ROLES for the development auth stub.",
      );
    }
    return {
      "X-User-Id": userId,
      "X-User-Roles": roles,
      ...(campusId ? { "X-Campus-Ids": campusId } : {}),
    };
  }
}

export class AdminApi {
  private readonly baseUrl =
    (import.meta.env.VITE_API_URL ?? "http://localhost:8000/api/v1").replace(
      /\/$/,
      "",
    );
  private readonly auth: AdminAuthProvider =
    new DevelopmentAdminAuthProvider();

  listCampuses(): Promise<Campus[]> {
    return this.request("/campus");
  }

  map(campusId: string): Promise<MapManifest> {
    return this.request(`/campuses/${encodeURIComponent(campusId)}/map`);
  }

  locations(campusId: string): Promise<Location[]> {
    return this.request(
      `/campuses/${encodeURIComponent(campusId)}/locations?limit=100`,
    );
  }

  issues(campusId: string): Promise<{ issues: DataIssue[] }> {
    return this.request("/admin/data-issues", { campusId });
  }

  checkpoints(campusId: string): Promise<Checkpoint[]> {
    return this.request(
      `/admin/checkpoints?campus_id=${encodeURIComponent(campusId)}`,
      { campusId },
    );
  }

  createCheckpoint(input: {
    campus_id: string;
    code: string;
    name: string;
    linked_node_id: string;
    geometry_source: string;
  }): Promise<Checkpoint> {
    return this.request("/admin/checkpoints", {
      method: "POST",
      campusId: input.campus_id,
      body: input,
    });
  }

  updateCheckpoint(
    campusId: string,
    code: string,
    input: {
      verification_status?: "proposed" | "unverified" | "verified";
      installation_status?: "not_installed" | "installed";
    },
  ): Promise<Checkpoint> {
    return this.request(
      `/admin/checkpoints/${encodeURIComponent(code)}?campus_id=${encodeURIComponent(campusId)}`,
      { method: "PATCH", campusId, body: input },
    );
  }

  mapWorkflow(campusId: string): Promise<MapWorkflow> {
    return this.request(
      `/admin/map-workflow?campus_id=${encodeURIComponent(campusId)}`,
      { campusId },
    );
  }

  setMapWorkflow(
    campusId: string,
    status: MapWorkflow["status"],
  ): Promise<MapWorkflow> {
    return this.request("/admin/map-workflow", {
      method: "PATCH",
      campusId,
      body: { campus_id: campusId, status },
    });
  }

  audit(campusId: string): Promise<AuditRecord[]> {
    return this.request(
      `/admin/audit?campus_id=${encodeURIComponent(campusId)}&limit=100`,
      { campusId },
    );
  }

  private async request<T>(
    path: string,
    options: {
      method?: "GET" | "POST" | "PATCH";
      campusId?: string;
      body?: unknown;
    } = {},
  ): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      method: options.method ?? "GET",
      headers: {
        Accept: "application/json",
        ...this.auth.headers(options.campusId),
        ...(options.body === undefined
          ? {}
          : { "Content-Type": "application/json" }),
      },
      ...(options.body === undefined
        ? {}
        : { body: JSON.stringify(options.body) }),
    });
    const text = await response.text();
    const payload: unknown = text ? JSON.parse(text) : null;
    if (!response.ok) {
      const detail =
        typeof payload === "object" &&
        payload !== null &&
        "detail" in payload
          ? payload.detail
          : `Admin API request failed (${response.status}).`;
      throw new Error(
        typeof detail === "string" ? detail : JSON.stringify(detail),
      );
    }
    return payload as T;
  }
}

export const adminApi = new AdminApi();
