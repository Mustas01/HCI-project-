import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { QRCodeSVG } from "qrcode.react";

import {
  adminApi,
  type AuditRecord,
  type Campus,
  type Checkpoint,
  type DataIssue,
  type Location,
  type MapManifest,
  type MapWorkflow,
} from "./adminApi";
import { suggestNextCheckpointCode } from "./adminLogic";
import { analyzeGraph } from "./graph";

type AuditResult = { records: AuditRecord[]; error: string | null };

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "Admin request failed.";
}

function propertyText(
  feature: { properties: Record<string, unknown> },
  key: string,
): string {
  const value = feature.properties[key];
  return typeof value === "string" ? value : "—";
}

function GraphViewer({ manifest }: { manifest: MapManifest }) {
  const graph = useMemo(
    () => analyzeGraph(manifest.network_nodes, manifest.network_edges),
    [manifest.network_nodes, manifest.network_edges],
  );
  const positions = useMemo(() => {
    const width = 800;
    const height = 440;
    const padding = 44;
    const xValues = graph.nodes.map((node) => node.x);
    const yValues = graph.nodes.map((node) => node.y);
    const minX = Math.min(...xValues);
    const maxX = Math.max(...xValues);
    const minY = Math.min(...yValues);
    const maxY = Math.max(...yValues);
    const scaleX = (width - padding * 2) / Math.max(maxX - minX, 1);
    const scaleY = (height - padding * 2) / Math.max(maxY - minY, 1);
    const scale = Math.min(scaleX, scaleY);
    return new Map(
      graph.nodes.map((node) => [
        node.id,
        {
          x: padding + (node.x - minX) * scale,
          y: height - padding - (node.y - minY) * scale,
        },
      ]),
    );
  }, [graph.nodes]);

  return (
    <div>
      <div className="graph-summary">
        <span>{graph.nodes.length} nodes</span>
        <span>{graph.edges.length} edges</span>
        <span>{graph.componentCount} connected component(s)</span>
      </div>
      <svg
        className="graph"
        viewBox="0 0 800 440"
        role="img"
        aria-label={`Local-metre campus graph, ${graph.nodes.length} nodes, ${graph.edges.length} edges, ${graph.componentCount} components`}
      >
        {graph.edges.map((edge) => {
          const start = positions.get(edge.from);
          const end = positions.get(edge.to);
          return start && end ? (
            <line
              key={edge.id}
              x1={start.x}
              y1={start.y}
              x2={end.x}
              y2={end.y}
              className={
                edge.verificationStatus === "approved"
                  ? "graph-edge"
                  : "graph-edge graph-edge-unverified"
              }
            />
          ) : null;
        })}
        {graph.nodes.map((node) => {
          const point = positions.get(node.id);
          return point ? (
            <g key={node.id}>
              <circle
                cx={point.x}
                cy={point.y}
                r="14"
                className={
                  graph.disconnectedNodeIds.includes(node.id)
                    ? "graph-node graph-node-disconnected"
                    : "graph-node"
                }
              />
              <text x={point.x + 19} y={point.y + 5} className="graph-label">
                {node.id}
              </text>
            </g>
          ) : null;
        })}
      </svg>
      <p className="muted">
        Graph coordinates use source local drawing metres; no geographic
        coordinates are inferred. Dashed edges are not approved.
      </p>
      {graph.disconnectedNodeIds.length ? (
        <p className="status status-error" role="alert">
          Disconnected from the largest component:{" "}
          {graph.disconnectedNodeIds.join(", ")}
        </p>
      ) : (
        <p className="status status-ok">All mapped nodes are connected.</p>
      )}
      <div className="edge-list">
        {graph.edges.map((edge) => (
          <span key={edge.id}>
            {edge.id}: {edge.from} → {edge.to} · {edge.verificationStatus}
          </span>
        ))}
      </div>
    </div>
  );
}

function Status({ value }: { value: string }) {
  const normalized = value.replaceAll("_", " ");
  return <span className={`tag tag-${value}`}>{normalized}</span>;
}

export function AdminApp() {
  const [campus, setCampus] = useState<Campus | null>(null);
  const [manifest, setManifest] = useState<MapManifest | null>(null);
  const [locations, setLocations] = useState<Location[]>([]);
  const [issues, setIssues] = useState<DataIssue[]>([]);
  const [checkpoints, setCheckpoints] = useState<Checkpoint[]>([]);
  const [workflow, setWorkflow] = useState<MapWorkflow | null>(null);
  const [audit, setAudit] = useState<AuditResult>({
    records: [],
    error: null,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [checkpointName, setCheckpointName] = useState("");
  const [checkpointNode, setCheckpointNode] = useState("");
  const [geometrySource, setGeometrySource] = useState("");
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [working, setWorking] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const campuses = await adminApi.listCampuses();
      const selectedCampus = campuses[0];
      if (!selectedCampus) {
        throw new Error("The API returned no campuses.");
      }
      const [nextManifest, nextLocations, nextIssues, nextCheckpoints, nextWorkflow, nextAudit] =
        await Promise.all([
          adminApi.map(selectedCampus.id),
          adminApi.locations(selectedCampus.id),
          adminApi.issues(selectedCampus.id),
          adminApi.checkpoints(selectedCampus.id),
          adminApi.mapWorkflow(selectedCampus.id),
          adminApi
            .audit(selectedCampus.id)
            .then((records): AuditResult => ({ records, error: null }))
            .catch((auditError: unknown): AuditResult => ({
              records: [],
              error: messageOf(auditError),
            })),
        ]);
      setCampus(selectedCampus);
      setManifest(nextManifest);
      setLocations(nextLocations);
      setIssues(nextIssues.issues);
      setCheckpoints(nextCheckpoints);
      setWorkflow(nextWorkflow);
      setAudit(nextAudit);
      setCheckpointNode((current) =>
        current || String(nextManifest.network_nodes[0]?.properties.node_id ?? ""),
      );
      setSelectedCode((current) =>
        current && nextCheckpoints.some((checkpoint) => checkpoint.code === current)
          ? current
          : nextCheckpoints[0]?.code ?? null,
      );
    } catch (loadError) {
      setError(messageOf(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const nextCode = useMemo(
    () => suggestNextCheckpointCode(checkpoints),
    [checkpoints],
  );
  const selectedCheckpoint =
    checkpoints.find((checkpoint) => checkpoint.code === selectedCode) ?? null;

  async function perform(action: () => Promise<unknown>) {
    setWorking(true);
    setError(null);
    try {
      await action();
      await refresh();
    } catch (actionError) {
      setError(messageOf(actionError));
    } finally {
      setWorking(false);
    }
  }

  async function createCheckpoint(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!campus) {
      return;
    }
    await perform(async () => {
      const created = await adminApi.createCheckpoint({
        campus_id: campus.id,
        code: nextCode ?? "",
        name: checkpointName.trim(),
        linked_node_id: checkpointNode,
        geometry_source: geometrySource.trim(),
      });
      setSelectedCode(created.code);
      setCheckpointName("");
      setGeometrySource("");
    });
  }

  async function changeWorkflow(status: MapWorkflow["status"]) {
    if (!campus) {
      return;
    }
    await perform(() => adminApi.setMapWorkflow(campus.id, status));
  }

  if (loading && !manifest) {
    return (
      <main className="shell">
        <p role="status">Loading campus administration…</p>
      </main>
    );
  }

  return (
    <main className="shell">
      <header className="page-header">
        <div>
          <p className="eyebrow">Limkokwing University · Regent Road</p>
          <h1>Campus data administration</h1>
          <p className="muted">
            Draft {manifest?.map_version ?? "map"} · local drawing metres ·{" "}
            {manifest?.gps_status ?? "GPS unavailable"}
          </p>
        </div>
        <button type="button" className="button button-muted" onClick={() => void refresh()}>
          Refresh data
        </button>
      </header>

      <section className="warning" role="alert">
        <strong>Unverified map data</strong>
        <span>
          Source geometry is unverified and is not field guidance. Do not assign
          latitude/longitude or invent entrances, paths, or checkpoints.
        </span>
      </section>
      {error ? (
        <p className="status status-error" role="alert">
          {error}
        </p>
      ) : null}
      {!manifest || !campus ? (
        <section className="panel">
          <h2>Admin API unavailable</h2>
          <p>
            Check the API URL, CORS allow-list, and development identity headers.
            No admin action was reported as successful.
          </p>
        </section>
      ) : (
        <>
          <section className="summary-grid" aria-label="Map summary">
            <article className="summary-card">
              <span>Map status</span>
              <strong>{workflow?.status ?? manifest.map_status}</strong>
            </article>
            <article className="summary-card">
              <span>Buildings · facilities · legend</span>
              <strong>
                {manifest.buildings.length} · {manifest.facilities.length} ·{" "}
                {manifest.legend_items.length}
              </strong>
            </article>
            <article className="summary-card">
              <span>Graph</span>
              <strong>
                {manifest.network_nodes.length} nodes ·{" "}
                {manifest.network_edges.length} edges
              </strong>
            </article>
            <article className="summary-card">
              <span>Checkpoints</span>
              <strong>{checkpoints.length}</strong>
            </article>
          </section>

          <section className="panel">
            <div className="section-heading">
              <div>
                <h2>Map draft and publishing</h2>
                <p className="muted">
                  Publishing requires every route graph node and edge to be
                  approved. It remains blocked for the supplied unverified data.
                </p>
              </div>
              <Status value={workflow?.status ?? manifest.map_status} />
            </div>
            <div className="button-row">
              <button
                className="button"
                type="button"
                disabled={working || workflow?.status !== "draft"}
                onClick={() => void changeWorkflow("review")}
              >
                Submit draft for review
              </button>
              <button
                className="button button-primary"
                type="button"
                disabled={working || workflow?.status !== "review"}
                onClick={() => void changeWorkflow("published")}
              >
                Publish approved map
              </button>
              <button
                className="button button-muted"
                type="button"
                disabled={working || workflow?.status !== "review"}
                onClick={() => void changeWorkflow("draft")}
              >
                Return to draft
              </button>
            </div>
            {workflow?.publish_blockers.length ? (
              <ul className="blocker-list">
                {workflow.publish_blockers.map((blocker) => (
                  <li key={blocker}>{blocker}</li>
                ))}
              </ul>
            ) : null}
          </section>

          <section className="panel">
            <div className="section-heading">
              <div>
                <h2>Pedestrian graph</h2>
                <p className="muted">
                  Connectivity and provenance from the supplied local-metre
                  network.
                </p>
              </div>
            </div>
            <GraphViewer manifest={manifest} />
          </section>

          <section className="panel">
            <div className="section-heading">
              <div>
                <h2>QR checkpoint management</h2>
                <p className="muted">
                  Codes contain IDs only. New entries are proposed and inactive
                  until reviewed and physically installed.
                </p>
              </div>
            </div>
            <form className="checkpoint-form" onSubmit={(event) => void createCheckpoint(event)}>
              <label>
                Checkpoint ID
                <input                 value={nextCode ?? "ID range exhausted"} readOnly aria-label="Suggested checkpoint ID" />
              </label>
              <label>
                Display name
                <input
                  value={checkpointName}
                  onChange={(event) => setCheckpointName(event.target.value)}
                  required
                  maxLength={160}
                />
              </label>
              <label>
                Link to existing graph node
                <select
                  value={checkpointNode}
                  onChange={(event) => setCheckpointNode(event.target.value)}
                  required
                >
                  {manifest.network_nodes.map((node) => {
                    const nodeId = propertyText(node, "node_id");
                    return (
                      <option key={nodeId} value={nodeId}>
                        {nodeId}
                      </option>
                    );
                  })}
                </select>
              </label>
              <label>
                Geometry provenance
                <input
                  value={geometrySource}
                  onChange={(event) => setGeometrySource(event.target.value)}
                  placeholder="Survey/source reference; do not guess"
                  required
                  maxLength={240}
                />
              </label>
              <button
                className="button button-primary"
                type="submit"
                disabled={working || nextCode === null}
              >
                Create proposed checkpoint
              </button>
            </form>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Linked node</th>
                    <th>Verification</th>
                    <th>Installation</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {checkpoints.map((checkpoint) => (
                    <tr key={checkpoint.code}>
                      <td>
                        <button
                          className="text-button"
                          type="button"
                          onClick={() => setSelectedCode(checkpoint.code)}
                        >
                          {checkpoint.code}
                        </button>
                      </td>
                      <td>{checkpoint.node_id ?? "not linked"}</td>
                      <td><Status value={checkpoint.verification_status} /></td>
                      <td><Status value={checkpoint.installation_status} /></td>
                      <td className="button-row">
                        <button
                          className="button button-small"
                          type="button"
                          disabled={working}
                          onClick={() =>
                            void perform(() =>
                              adminApi.updateCheckpoint(campus.id, checkpoint.code, {
                                verification_status: "verified",
                                installation_status: "installed",
                              }),
                            )
                          }
                        >
                          Activate
                        </button>
                        <button
                          className="button button-small button-muted"
                          type="button"
                          disabled={working}
                          onClick={() =>
                            void perform(() =>
                              adminApi.updateCheckpoint(campus.id, checkpoint.code, {
                                verification_status: "unverified",
                                installation_status: "not_installed",
                              }),
                            )
                          }
                        >
                          Revoke
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {selectedCheckpoint ? (
              <div className="qr-print-card">
                <div>
                  <h3>Printable checkpoint QR</h3>
                  <p>{selectedCheckpoint.code}</p>
                  <p className="muted">
                    QR payload is the identifier only. Print only after the
                    location has been reviewed and the physical installation
                    approved.
                  </p>
                  <button
                    type="button"
                    className="button button-muted no-print"
                    onClick={() => window.print()}
                  >
                    Print QR
                  </button>
                </div>
                <QRCodeSVG
                  value={selectedCheckpoint.code}
                  size={176}
                  level="M"
                  marginSize={4}
                  title={`QR code containing checkpoint ID ${selectedCheckpoint.code}`}
                />
              </div>
            ) : null}
          </section>

          <section className="panel">
            <h2>Buildings and locations</h2>
            <p className="muted">
              Search data remains non-routable until entrances and verified
              graph links are provided.
            </p>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Category</th>
                    <th>Source</th>
                    <th>Verification</th>
                    <th>Routing</th>
                  </tr>
                </thead>
                <tbody>
                  {locations.map((location) => (
                    <tr key={`${location.source_layer}-${location.id}`}>
                      <td>{location.name || "(unlabelled in source)"}</td>
                      <td>{location.category}</td>
                      <td>{location.source_layer}</td>
                      <td><Status value={location.verification_status} /></td>
                      <td>{location.route_status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel">
            <h2>Source data issues</h2>
            <ul className="issue-list">
              {issues.map((issue) => (
                <li key={issue.code}>
                  <Status value={issue.severity} />
                  <strong>{issue.code}</strong>
                  {issue.count !== undefined ? <span>({issue.count})</span> : null}
                  <span>{issue.message}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="panel">
            <h2>Audit log</h2>
            {audit.error ? (
              <p className="status status-error" role="status">
                Audit access unavailable: {audit.error}
              </p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Actor</th>
                      <th>Action</th>
                      <th>Entity</th>
                    </tr>
                  </thead>
                  <tbody>
                    {audit.records.map((record) => (
                      <tr key={record.id}>
                        <td>{new Date(record.created_at).toLocaleString()}</td>
                        <td>{record.actor_profile_id ?? "system"}</td>
                        <td>{record.action}</td>
                        <td>{record.entity_type} · {record.entity_id ?? "—"}</td>
                      </tr>
                    ))}
                    {!audit.records.length ? (
                      <tr><td colSpan={4}>No admin actions recorded.</td></tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}
