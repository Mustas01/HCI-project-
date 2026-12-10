"""Create the local-metre campus schema and GIS staging tables."""

from alembic import op

revision = "0001_local_metres"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS postgis")
    for statement in """
        CREATE TYPE record_status AS ENUM (
          'draft', 'field_verified', 'approved', 'restricted', 'retired'
        );
        CREATE TYPE user_role AS ENUM (
          'student', 'staff', 'guest', 'mapping_operator',
          'campus_admin', 'system_admin'
        );
        CREATE TYPE session_status AS ENUM (
          'active', 'paused', 'completed', 'cancelled', 'expired'
        );
        CREATE TYPE confirmation_method AS ENUM (
          'qr_verified', 'gps_estimated', 'ble_estimated', 'user_confirmed'
        );
        CREATE TYPE consent_scope AS ENUM (
          'navigation_steps', 'on_campus_activity',
          'precise_location', 'analytics'
        );
        CREATE TYPE graph_node_type AS ENUM (
          'path_intersection', 'building_entrance',
          'corridor_junction', 'room_access', 'stair_landing',
          'elevator_lobby', 'ramp_connection', 'checkpoint', 'other'
        );
        CREATE TYPE graph_edge_type AS ENUM (
          'outdoor_path', 'corridor', 'stairs', 'ramp',
          'elevator', 'doorway', 'other'
        );

        CREATE TABLE campuses (
          id UUID PRIMARY KEY,
          code TEXT NOT NULL UNIQUE,
          name TEXT NOT NULL,
          description TEXT,
          boundary geometry(MultiPolygon, 0),
          local_crs TEXT NOT NULL DEFAULT 'LOCAL_DRAWING_METRES',
          georeferencing_status TEXT NOT NULL DEFAULT 'unavailable'
            CHECK (georeferencing_status IN ('unavailable', 'configured')),
          local_to_wgs84_transform JSONB,
          status record_status NOT NULL DEFAULT 'draft',
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );

        CREATE TABLE map_versions (
          id UUID PRIMARY KEY,
          campus_id UUID NOT NULL REFERENCES campuses(id),
          version_number INTEGER NOT NULL,
          title TEXT NOT NULL,
          change_summary TEXT,
          status TEXT NOT NULL CHECK (
            status IN ('draft', 'review', 'published', 'archived')
          ),
          coordinate_space TEXT NOT NULL DEFAULT 'LOCAL_DRAWING_METRES'
            CHECK (coordinate_space = 'LOCAL_DRAWING_METRES'),
          published_at TIMESTAMPTZ,
          published_by UUID,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          UNIQUE (campus_id, version_number)
        );

        CREATE TABLE buildings (
          id UUID PRIMARY KEY,
          campus_id UUID NOT NULL REFERENCES campuses(id),
          map_version_id UUID NOT NULL REFERENCES map_versions(id),
          source_id TEXT NOT NULL,
          code TEXT NOT NULL,
          name TEXT NOT NULL,
          description TEXT,
          footprint geometry(MultiPolygon, 0),
          access_status record_status NOT NULL DEFAULT 'draft',
          is_public BOOLEAN NOT NULL DEFAULT TRUE,
          source_reference TEXT,
          geometry_source TEXT,
          verification_status TEXT NOT NULL DEFAULT 'unverified',
          confidence TEXT,
          last_verified_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          UNIQUE (campus_id, map_version_id, source_id)
        );

        CREATE TABLE building_floors (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          building_id UUID NOT NULL REFERENCES buildings(id),
          floor_code TEXT NOT NULL,
          floor_name TEXT NOT NULL,
          floor_order INTEGER NOT NULL,
          elevation_m NUMERIC(8,2),
          floor_plan_asset_key TEXT,
          plan_width_m NUMERIC(10,2),
          plan_height_m NUMERIC(10,2),
          north_rotation_deg NUMERIC(7,2) DEFAULT 0,
          status record_status NOT NULL DEFAULT 'draft',
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          UNIQUE (building_id, floor_code),
          UNIQUE (building_id, floor_order)
        );

        CREATE TABLE rooms (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          floor_id UUID NOT NULL REFERENCES building_floors(id),
          room_code TEXT NOT NULL,
          name TEXT NOT NULL,
          description TEXT,
          room_type TEXT,
          geometry geometry(Geometry, 0),
          access_point geometry(Point, 0),
          is_public BOOLEAN NOT NULL DEFAULT FALSE,
          status record_status NOT NULL DEFAULT 'draft',
          source_reference TEXT,
          geometry_source TEXT,
          verification_status TEXT NOT NULL DEFAULT 'unverified',
          confidence TEXT,
          last_verified_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          UNIQUE (floor_id, room_code)
        );

        CREATE TABLE campus_locations (
          id UUID PRIMARY KEY,
          campus_id UUID NOT NULL REFERENCES campuses(id),
          map_version_id UUID NOT NULL REFERENCES map_versions(id),
          building_id UUID REFERENCES buildings(id),
          floor_id UUID REFERENCES building_floors(id),
          room_id UUID REFERENCES rooms(id),
          source_id TEXT NOT NULL,
          code TEXT NOT NULL,
          name TEXT NOT NULL,
          description TEXT,
          category TEXT NOT NULL,
          location_point geometry(Point, 0),
          is_public BOOLEAN NOT NULL DEFAULT TRUE,
          searchable BOOLEAN NOT NULL DEFAULT TRUE,
          status record_status NOT NULL DEFAULT 'draft',
          geometry_source TEXT,
          verification_status TEXT NOT NULL DEFAULT 'unverified',
          confidence TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          UNIQUE (campus_id, map_version_id, source_id)
        );

        CREATE TABLE pedestrian_nodes (
          id UUID PRIMARY KEY,
          campus_id UUID NOT NULL REFERENCES campuses(id),
          map_version_id UUID NOT NULL REFERENCES map_versions(id),
          source_node_id TEXT NOT NULL,
          building_id UUID REFERENCES buildings(id),
          floor_id UUID REFERENCES building_floors(id),
          node_type graph_node_type NOT NULL,
          label TEXT,
          position geometry(Point, 0) NOT NULL,
          accessible BOOLEAN,
          status record_status NOT NULL DEFAULT 'draft',
          geometry_source TEXT,
          verification_status TEXT NOT NULL DEFAULT 'unverified',
          confidence TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          UNIQUE (campus_id, map_version_id, source_node_id)
        );

        CREATE TABLE pedestrian_edges (
          id UUID PRIMARY KEY,
          campus_id UUID NOT NULL REFERENCES campuses(id),
          map_version_id UUID NOT NULL REFERENCES map_versions(id),
          source_edge_id TEXT NOT NULL,
          from_node_id UUID NOT NULL REFERENCES pedestrian_nodes(id),
          to_node_id UUID NOT NULL REFERENCES pedestrian_nodes(id),
          edge_type graph_edge_type NOT NULL,
          path_geometry geometry(LineString, 0) NOT NULL,
          length_m NUMERIC(10,2) NOT NULL CHECK (length_m >= 0),
          estimated_seconds INTEGER CHECK (estimated_seconds >= 0),
          bidirectional BOOLEAN NOT NULL DEFAULT TRUE,
          step_free BOOLEAN,
          covered BOOLEAN,
          surface_type TEXT,
          access_status record_status NOT NULL DEFAULT 'draft',
          access_restriction TEXT,
          closure_reason TEXT,
          geometry_source TEXT,
          verification_status TEXT NOT NULL DEFAULT 'unverified',
          confidence TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          CHECK (from_node_id <> to_node_id),
          UNIQUE (campus_id, map_version_id, source_edge_id)
        );

        CREATE TABLE checkpoints (
          id UUID PRIMARY KEY,
          campus_id UUID NOT NULL REFERENCES campuses(id),
          map_version_id UUID NOT NULL REFERENCES map_versions(id),
          source_id TEXT NOT NULL,
          building_id UUID REFERENCES buildings(id),
          floor_id UUID REFERENCES building_floors(id),
          location_id UUID REFERENCES campus_locations(id),
          linked_node_id UUID REFERENCES pedestrian_nodes(id),
          code TEXT NOT NULL,
          name TEXT NOT NULL,
          checkpoint_type TEXT NOT NULL,
          position geometry(Point, 0),
          status record_status NOT NULL DEFAULT 'draft',
          verification_status TEXT NOT NULL DEFAULT 'unverified',
          installation_status TEXT NOT NULL DEFAULT 'not_installed',
          geometry_source TEXT,
          confidence TEXT,
          public_access BOOLEAN NOT NULL DEFAULT TRUE,
          installed_at TIMESTAMPTZ,
          last_inspected_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          UNIQUE (campus_id, map_version_id, code),
          UNIQUE (campus_id, map_version_id, source_id)
        );

        CREATE TABLE qr_tokens (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          checkpoint_id UUID NOT NULL REFERENCES checkpoints(id),
          token_hash TEXT NOT NULL UNIQUE,
          token_version INTEGER NOT NULL DEFAULT 1,
          active BOOLEAN NOT NULL DEFAULT TRUE,
          valid_from TIMESTAMPTZ,
          valid_until TIMESTAMPTZ,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );

        CREATE TABLE legend_items (
          id UUID PRIMARY KEY,
          campus_id UUID NOT NULL REFERENCES campuses(id),
          map_version_id UUID NOT NULL REFERENCES map_versions(id),
          source_id TEXT NOT NULL,
          label_as_read TEXT NOT NULL,
          legend_group TEXT,
          located_on_map BOOLEAN NOT NULL DEFAULT FALSE,
          map_feature_id TEXT,
          building_id UUID REFERENCES buildings(id),
          status record_status NOT NULL DEFAULT 'draft',
          verification_status TEXT NOT NULL DEFAULT 'unverified',
          notes TEXT,
          UNIQUE (campus_id, map_version_id, source_id)
        );

        CREATE TABLE gis_features (
          id UUID PRIMARY KEY,
          campus_id UUID NOT NULL REFERENCES campuses(id),
          map_version_id UUID NOT NULL REFERENCES map_versions(id),
          source_layer TEXT NOT NULL,
          source_id TEXT NOT NULL,
          properties JSONB NOT NULL DEFAULT '{}'::jsonb,
          geometry geometry(Geometry, 0),
          status record_status NOT NULL DEFAULT 'draft',
          geometry_source TEXT,
          verification_status TEXT NOT NULL DEFAULT 'unverified',
          confidence TEXT,
          imported_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          UNIQUE (campus_id, map_version_id, source_layer, source_id)
        );

        CREATE TABLE profiles (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          auth_provider TEXT,
          auth_subject TEXT,
          email TEXT,
          display_name TEXT,
          university_identifier TEXT,
          account_type TEXT NOT NULL CHECK (
            account_type IN ('registered', 'guest')
          ),
          status TEXT NOT NULL DEFAULT 'active' CHECK (
            status IN ('active', 'suspended', 'deleted')
          ),
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          UNIQUE (auth_provider, auth_subject)
        );

        CREATE TABLE profile_roles (
          profile_id UUID NOT NULL REFERENCES profiles(id),
          role user_role NOT NULL,
          campus_id UUID REFERENCES campuses(id),
          granted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          granted_by UUID REFERENCES profiles(id),
          PRIMARY KEY (profile_id, role, campus_id)
        );

        CREATE TABLE consent_records (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          profile_id UUID NOT NULL REFERENCES profiles(id),
          scope consent_scope NOT NULL,
          consent_version TEXT NOT NULL,
          granted BOOLEAN NOT NULL,
          granted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          revoked_at TIMESTAMPTZ,
          capture_method TEXT,
          policy_reference TEXT
        );

        CREATE TABLE navigation_sessions (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          profile_id UUID NOT NULL REFERENCES profiles(id),
          campus_id UUID NOT NULL REFERENCES campuses(id),
          map_version_id UUID NOT NULL REFERENCES map_versions(id),
          origin_location_id UUID REFERENCES campus_locations(id),
          origin_checkpoint_id UUID REFERENCES checkpoints(id),
          destination_location_id UUID NOT NULL REFERENCES campus_locations(id),
          status session_status NOT NULL DEFAULT 'active',
          step_tracking_enabled BOOLEAN NOT NULL DEFAULT FALSE,
          location_tracking_enabled BOOLEAN NOT NULL DEFAULT FALSE,
          started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          paused_at TIMESTAMPTZ,
          completed_at TIMESTAMPTZ,
          total_steps BIGINT NOT NULL DEFAULT 0 CHECK (total_steps >= 0),
          planned_distance_m NUMERIC(12,2),
          step_distance_m NUMERIC(12,2),
          gps_distance_m NUMERIC(12,2),
          os_distance_m NUMERIC(12,2),
          distance_source TEXT,
          arrival_method confirmation_method,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );

        CREATE TABLE navigation_routes (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          session_id UUID NOT NULL REFERENCES navigation_sessions(id),
          map_version_id UUID NOT NULL REFERENCES map_versions(id),
          route_geometry geometry(LineString, 0),
          distance_m NUMERIC(12,2) NOT NULL,
          estimated_seconds INTEGER,
          algorithm TEXT NOT NULL DEFAULT 'astar',
          preferences JSONB NOT NULL DEFAULT '{}'::jsonb,
          calculated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );

        CREATE TABLE route_segments (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          route_id UUID NOT NULL REFERENCES navigation_routes(id),
          sequence_number INTEGER NOT NULL,
          edge_id UUID REFERENCES pedestrian_edges(id),
          instruction TEXT,
          floor_from_id UUID REFERENCES building_floors(id),
          floor_to_id UUID REFERENCES building_floors(id),
          distance_m NUMERIC(10,2),
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          UNIQUE (route_id, sequence_number)
        );

        CREATE TABLE activity_sessions (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          profile_id UUID NOT NULL REFERENCES profiles(id),
          campus_id UUID NOT NULL REFERENCES campuses(id),
          status session_status NOT NULL DEFAULT 'active',
          started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          ended_at TIMESTAMPTZ,
          total_steps BIGINT NOT NULL DEFAULT 0 CHECK (total_steps >= 0),
          estimated_distance_m NUMERIC(12,2),
          distance_source TEXT,
          consent_record_id UUID REFERENCES consent_records(id),
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );

        CREATE TABLE step_measurements (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          profile_id UUID NOT NULL REFERENCES profiles(id),
          navigation_session_id UUID REFERENCES navigation_sessions(id),
          activity_session_id UUID REFERENCES activity_sessions(id),
          device_key TEXT NOT NULL,
          event_id UUID NOT NULL,
          cumulative_steps BIGINT,
          step_delta INTEGER NOT NULL CHECK (step_delta >= 0),
          source TEXT NOT NULL,
          recorded_at TIMESTAMPTZ NOT NULL,
          received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
          UNIQUE (profile_id, device_key, event_id),
          CHECK (
            (navigation_session_id IS NOT NULL AND activity_session_id IS NULL)
            OR (navigation_session_id IS NULL AND activity_session_id IS NOT NULL)
          )
        );

        CREATE TABLE position_observations (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          profile_id UUID NOT NULL REFERENCES profiles(id),
          navigation_session_id UUID REFERENCES navigation_sessions(id),
          activity_session_id UUID REFERENCES activity_sessions(id),
          position geometry(Point, 0) NOT NULL,
          accuracy_m NUMERIC(10,2),
          altitude_m NUMERIC(10,2),
          heading_deg NUMERIC(7,2),
          source TEXT NOT NULL CHECK (
            source IN ('gps', 'ble', 'qr', 'manual', 'dead_reckoning')
          ),
          observed_at TIMESTAMPTZ NOT NULL,
          received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          metadata JSONB NOT NULL DEFAULT '{}'::jsonb
        );

        CREATE TABLE checkpoint_visits (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          profile_id UUID NOT NULL REFERENCES profiles(id),
          checkpoint_id UUID NOT NULL REFERENCES checkpoints(id),
          navigation_session_id UUID REFERENCES navigation_sessions(id),
          activity_session_id UUID REFERENCES activity_sessions(id),
          scanned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          validation_status TEXT NOT NULL CHECK (
            validation_status IN ('accepted', 'rejected', 'review', 'pending')
          ),
          validation_reason TEXT,
          device_key TEXT,
          event_id UUID,
          UNIQUE (profile_id, device_key, event_id)
        );

        CREATE TABLE arrival_confirmations (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          navigation_session_id UUID NOT NULL REFERENCES navigation_sessions(id),
          destination_location_id UUID NOT NULL REFERENCES campus_locations(id),
          method confirmation_method NOT NULL,
          confidence NUMERIC(5,4),
          confirmed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          metadata JSONB NOT NULL DEFAULT '{}'::jsonb
        );

        CREATE TABLE audit_logs (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          actor_profile_id UUID REFERENCES profiles(id),
          action TEXT NOT NULL,
          entity_type TEXT NOT NULL,
          entity_id UUID,
          before_data JSONB,
          after_data JSONB,
          ip_address INET,
          user_agent TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );

        CREATE INDEX idx_buildings_footprint ON buildings USING GIST (footprint);
        CREATE INDEX idx_locations_point ON campus_locations USING GIST (location_point);
        CREATE INDEX idx_nodes_position ON pedestrian_nodes USING GIST (position);
        CREATE INDEX idx_edges_geometry ON pedestrian_edges USING GIST (path_geometry);
        CREATE INDEX idx_rooms_geometry ON rooms USING GIST (geometry);
        CREATE INDEX idx_checkpoints_position ON checkpoints USING GIST (position);
        CREATE INDEX idx_gis_features_geometry ON gis_features USING GIST (geometry);
        CREATE INDEX idx_sessions_profile_started
          ON navigation_sessions(profile_id, started_at DESC);
        CREATE INDEX idx_steps_nav_session
          ON step_measurements(navigation_session_id, recorded_at);
        CREATE INDEX idx_checkpoint_visits_session
          ON checkpoint_visits(navigation_session_id, scanned_at);
        """.split(";"):
        if statement.strip():
            op.execute(statement)


def downgrade() -> None:
    for statement in """
        DROP TABLE IF EXISTS audit_logs, arrival_confirmations,
          checkpoint_visits, position_observations, step_measurements,
          activity_sessions, route_segments, navigation_routes,
          navigation_sessions, consent_records, profile_roles, profiles,
          gis_features, legend_items, qr_tokens, checkpoints,
          pedestrian_edges, pedestrian_nodes, campus_locations,
          rooms, building_floors, buildings, map_versions, campuses CASCADE;
        DROP TYPE IF EXISTS graph_edge_type, graph_node_type,
          consent_scope, confirmation_method, session_status,
          user_role, record_status CASCADE;
        """.split(";"):
        if statement.strip():
            op.execute(statement)
