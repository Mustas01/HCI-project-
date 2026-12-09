"""Persist admin-managed checkpoint overrides and map workflow state."""

from alembic import op

revision = "0003_admin_workflow"
down_revision = "0002_graph_sessions"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE admin_checkpoints (
          id UUID PRIMARY KEY,
          campus_id UUID NOT NULL,
          code TEXT NOT NULL,
          name TEXT NOT NULL,
          linked_node_id TEXT NOT NULL,
          verification_status TEXT NOT NULL DEFAULT 'proposed'
            CHECK (verification_status IN ('proposed', 'unverified', 'verified')),
          installation_status TEXT NOT NULL DEFAULT 'not_installed'
            CHECK (installation_status IN ('not_installed', 'installed')),
          geometry_source TEXT,
          confidence TEXT,
          created_by UUID NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          UNIQUE (campus_id, code)
        )
        """
    )
    op.execute(
        """
        CREATE TABLE map_workflow_states (
          map_version_id UUID PRIMARY KEY,
          campus_id UUID NOT NULL,
          status TEXT NOT NULL
            CHECK (status IN ('draft', 'review', 'published')),
          updated_by UUID NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          published_at TIMESTAMPTZ
        )
        """
    )


def downgrade() -> None:
    op.execute("DROP TABLE IF EXISTS map_workflow_states")
    op.execute("DROP TABLE IF EXISTS admin_checkpoints")
