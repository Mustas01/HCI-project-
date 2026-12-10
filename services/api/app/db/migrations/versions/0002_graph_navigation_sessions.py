"""Support navigation sessions that end at existing graph nodes."""

from alembic import op

revision = "0002_graph_sessions"
down_revision = "0001_local_metres"
branch_labels = None
depends_on = None


def upgrade() -> None:
    for statement in """
        ALTER TABLE navigation_sessions
          ALTER COLUMN destination_location_id DROP NOT NULL,
          ADD COLUMN origin_node_id TEXT,
          ADD COLUMN destination_node_id TEXT,
          ADD COLUMN route_node_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
          ADD COLUMN route_edge_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
          ADD COLUMN planned_distance_m NUMERIC(12,2);
        ALTER TABLE checkpoint_visits
          ALTER COLUMN device_key SET NOT NULL,
          ALTER COLUMN event_id SET NOT NULL;
        ALTER TABLE audit_logs
          ADD COLUMN campus_id UUID REFERENCES campuses(id);
        ALTER TABLE arrival_confirmations
          ALTER COLUMN destination_location_id DROP NOT NULL,
          ADD COLUMN destination_node_id TEXT;
        """.split(";"):
        if statement.strip():
            op.execute(statement)


def downgrade() -> None:
    for statement in """
        ALTER TABLE checkpoint_visits
          ALTER COLUMN device_key DROP NOT NULL,
          ALTER COLUMN event_id DROP NOT NULL;
        ALTER TABLE navigation_sessions
          DROP COLUMN planned_distance_m,
          DROP COLUMN route_edge_ids,
          DROP COLUMN route_node_ids,
          DROP COLUMN destination_node_id,
          DROP COLUMN origin_node_id;
        ALTER TABLE arrival_confirmations
          DROP COLUMN destination_node_id;
        ALTER TABLE audit_logs
          DROP COLUMN campus_id;
        """.split(";"):
        if statement.strip():
            op.execute(statement)
    op.execute(
        "ALTER TABLE navigation_sessions ALTER COLUMN destination_location_id SET NOT NULL"
    )
    op.execute(
        "ALTER TABLE arrival_confirmations "
        "ALTER COLUMN destination_location_id SET NOT NULL"
    )
