export type CampusSummary = {
  id: string;
  code: string;
  name: string;
  status: string;
  coordinate_space: "EPSG:4326";
};

export type GeoJsonGeometry = {
  type: string;
  coordinates: unknown;
};

export type CampusFeature = {
  type: string;
  properties: Record<string, unknown>;
  geometry: GeoJsonGeometry | null;
};

export type MapManifest = {
  campus_id: string;
  campus_code: string;
  map_version_id: string;
  map_version: string;
  map_status: string;
  coordinate_space: "EPSG:4326";
  srid: 4326;
  georeferenced: boolean;
  gps_available: boolean;
  gps_status: string;
  dev_unverified_data_enabled: boolean;
  contains_unverified_data: boolean;
  banner: string;
  buildings: CampusFeature[];
  facilities: CampusFeature[];
  entrances: CampusFeature[];
  legend_items: CampusFeature[];
  checkpoints: CampusFeature[];
  network_nodes: CampusFeature[];
  network_edges: CampusFeature[];
  campus_boundary: CampusFeature[];
};

export type LocationResult = {
  id: string;
  name: string;
  category: string;
  source_layer: string;
  mapped: boolean;
  routable: boolean;
  route_status: string;
  geometry_source: string | null;
  verification_status: string;
  confidence: string | null;
  used_unverified_data: boolean;
};

export type RoutePreferences = {
  avoid_stairs: boolean;
  step_free_only: boolean;
};

export type CheckpointScanPayload = {
  code: string;
  event_id: string;
  device_key: string;
  navigation_session_id: string | null;
  scanned_at: string;
};

export type NavigationCreatePayload = {
  campus_id: string;
  origin_checkpoint_code: string;
  destination_node_id: string;
  step_tracking_enabled: boolean;
  location_tracking_enabled: boolean;
  preferences: RoutePreferences;
  client_session_id: string;
};

export type NavigationSessionResponse = {
  id: string;
  status: string;
  destination: {
    id: string;
    name: string;
    building_destination: boolean;
  };
  route: {
    node_ids: string[];
    edge_ids: string[];
    distance_m: number;
    used_unverified_data: boolean;
    warnings: string[];
    edges: Array<{
      edge_id: string;
      from_node: string;
      to_node: string;
      length_m_approx: number;
      step_free: string;
      verification_status: string;
      geometry: GeoJsonGeometry;
    }>;
  };
  step_tracking_enabled: boolean;
  location_tracking_enabled: boolean;
};

export type CheckpointResponse = {
  visit_id: string;
  duplicate: boolean;
  validation_status: string;
  server_verified: boolean;
  dev_mode: boolean;
  anchor: {
    node_id: string;
    position: GeoJsonGeometry;
    verification_status: string;
  };
  checkpoint: {
    code: string;
    node_id: string;
    verification_status: string;
    installation_status: string;
    server_verified: boolean;
    dev_mode: boolean;
  };
  arrival: {
    method: string;
    confidence: number | null;
    confirmed_at: string | null;
  } | null;
};

export type StepEventPayload = {
  event_id: string;
  device_key: string;
  cumulative_steps: number | null;
  step_delta: number;
  source:
    | "android_step_counter"
    | "android_step_detector"
    | "ios_pedometer"
    | "accelerometer_fallback";
  recorded_at: string;
  metadata: Record<string, unknown>;
};

export type PendingEvent =
  | {
      id: string;
      type: "navigation_create";
      sessionId: string;
      createdAt: number;
      attempts: number;
      nextAttemptAt: number;
      lastError: string | null;
      payload: NavigationCreatePayload;
    }
  | {
      id: string;
      type: "checkpoint_scan";
      sessionId: string | null;
      createdAt: number;
      attempts: number;
      nextAttemptAt: number;
      lastError: string | null;
      payload: CheckpointScanPayload;
    }
  | {
      id: string;
      type: "navigation_step";
      sessionId: string;
      createdAt: number;
      attempts: number;
      nextAttemptAt: number;
      lastError: string | null;
      payload: StepEventPayload;
    }
  | {
      id: string;
      type: "navigation_complete";
      sessionId: string;
      createdAt: number;
      attempts: number;
      nextAttemptAt: number;
      lastError: string | null;
      payload: {
        method: "user_confirmed" | "qr_verified";
        confidence: number | null;
        metadata: Record<string, unknown>;
      };
    }
  | {
      id: string;
      type: "activity_step";
      sessionId: string;
      createdAt: number;
      attempts: number;
      nextAttemptAt: number;
      lastError: string | null;
      payload: StepEventPayload;
    }
  | {
      id: string;
      type: "activity_complete";
      sessionId: string;
      createdAt: number;
      attempts: number;
      nextAttemptAt: number;
      lastError: string | null;
      payload: Record<string, never>;
    };
