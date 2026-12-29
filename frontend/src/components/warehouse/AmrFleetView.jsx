import { useState } from 'react';
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  Compass,
  Gauge,
  Loader2,
  MapPin,
  Navigation,
  Play,
  ShieldCheck,
} from 'lucide-react';
import { WAREHOUSE_MAP_ZONES } from '../../data/warehouseMockData';

const AMR_STATE_META = {
  Idle: { badge: 'green', color: '#10b981' },
  Busy: { badge: 'blue', color: '#2563eb' },
  Picking: { badge: 'cyan', color: '#0891b2' },
  Charging: { badge: 'orange', color: '#f59e0b' },
  Failed: { badge: 'red', color: '#ef4444' },
};

function getBatteryColor(battery) {
  if (battery >= 70) return 'green';
  if (battery >= 35) return 'orange';
  return 'red';
}

function getTaskStatusBadge(status) {
  if (status === 'In Progress') return 'cyan';
  if (status === 'Assigned') return 'blue';
  if (status === 'Completed') return 'green';
  if (status === 'Pending') return 'orange';
  return 'slate';
}

// Project backend grid coordinates (e.g. 1..10) nicely onto the 0..100 SVG floor map
// while keeping displayed numeric coordinates 100% faithful to backend values.
function toMapCoord(value) {
  const num = Number(value || 0);
  if (num <= 12) {
    return Math.max(8, Math.min(92, 12 + num * 7.2));
  }
  return Math.max(6, Math.min(94, num));
}

export default function AmrFleetView({
  amrs = [],
  onSimulateMovement,
  onCompletePicking,
}) {
  const [selectedAmrId, setSelectedAmrId] = useState('');
  const [movingRobots, setMovingRobots] = useState({});
  const [completingOrders, setCompletingOrders] = useState({});
  const [feedback, setFeedback] = useState(null);

  const selectedAmr =
    amrs.find((a) => a.id === selectedAmrId) || amrs[0] || null;

  const handleSimulateMove = async (amr) => {
    if (
      !onSimulateMovement ||
      amr.status !== 'Busy' ||
      !amr.assignedTask ||
      movingRobots[amr.id]
    ) {
      return;
    }

    setMovingRobots((prev) => ({ ...prev, [amr.id]: true }));
    setFeedback(null);

    try {
      const result = await onSimulateMovement(amr.id);
      const movement = result?.movement;

      setFeedback({
        type: 'success',
        message: movement
          ? `${movement.robotCode} moved to (${movement.to?.x}, ${movement.to?.y}) · Remaining battery: ${movement.remainingBattery}% · Robot status: ${movement.status} · Task ${movement.taskNumber} is now In Progress.`
          : `${amr.id} movement completed.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || `Failed to simulate movement for ${amr.id}.`,
      });
    } finally {
      setMovingRobots((prev) => ({ ...prev, [amr.id]: false }));
    }
  };

  const handleCompleteTaskPicking = async (amr) => {
    const orderIdentifier =
      amr.assignedOrderDatabaseId ?? amr.assignedOrderId;

    if (
      !onCompletePicking ||
      amr.status !== 'Picking' ||
      amr.assignedTaskStatus !== 'In Progress' ||
      !orderIdentifier ||
      completingOrders[orderIdentifier]
    ) {
      return;
    }

    setCompletingOrders((prev) => ({ ...prev, [orderIdentifier]: true }));
    setFeedback(null);

    try {
      const result = await onCompletePicking(orderIdentifier);
      const orderNum = result?.order?.order_number || amr.assignedOrderId;

      setFeedback({
        type: 'success',
        message: `Picking completed for ${orderNum}. Inventory batches & product stock deducted, task marked Completed, and ${amr.id} released to Idle.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err.message || `Failed to complete picking for ${amr.id}.`,
      });
    } finally {
      setCompletingOrders((prev) => ({ ...prev, [orderIdentifier]: false }));
    }
  };

  return (
    <>
      {feedback && (
        <div
          role="status"
          style={{
            padding: '12px 16px',
            borderRadius: 12,
            background:
              feedback.type === 'success' ? '#ecfdf5' : '#fef2f2',
            border: `1px solid ${
              feedback.type === 'success' ? '#a7f3d0' : '#fecaca'
            }`,
            color: feedback.type === 'success' ? '#047857' : '#b91c1c',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            fontSize: 13.5,
            fontWeight: 600,
          }}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
          ) : (
            <AlertCircle size={18} style={{ flexShrink: 0 }} />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      <div className="wh-grid-3">
        {amrs.map((amr) => {
          const stateMeta = AMR_STATE_META[amr.status] || AMR_STATE_META.Idle;
          const batteryTone = getBatteryColor(amr.battery);
          const isSelected = selectedAmr?.id === amr.id;

          const canSimulateMove =
            amr.status === 'Busy' && Boolean(amr.assignedTask);
          const isMoving = Boolean(movingRobots[amr.id]);

          const orderIdentifier =
            amr.assignedOrderDatabaseId ?? amr.assignedOrderId;
          const canCompletePicking =
            amr.status === 'Picking' &&
            amr.assignedTaskStatus === 'In Progress' &&
            Boolean(orderIdentifier);
          const isCompleting = Boolean(completingOrders[orderIdentifier]);

          return (
            <div
              key={amr.id}
              className={`wh-amr-card ${amr.status === 'Failed' ? 'is-failed' : ''}`}
              style={{
                borderColor: isSelected ? '#2563eb' : undefined,
                boxShadow: isSelected
                  ? '0 0 0 3px rgba(37, 99, 235, 0.12)'
                  : undefined,
              }}
            >
              <div className="wh-amr-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div
                    className={`wh-kpi-icon ${
                      amr.status === 'Failed'
                        ? 'red'
                        : amr.status === 'Idle'
                          ? 'green'
                          : 'blue'
                    }`}
                  >
                    <Bot size={20} />
                  </div>
                  <div>
                    <div className="wh-amr-id">{amr.id}</div>
                    <div style={{ fontSize: 12, color: '#64748b' }}>
                      {amr.name}
                    </div>
                  </div>
                </div>

                <span className={`wh-badge ${stateMeta.badge}`}>
                  {amr.status}
                </span>
              </div>

              <div className="wh-progress-row">
                <div className="wh-progress-head">
                  <span>Battery Level</span>
                  <strong>{amr.battery}%</strong>
                </div>
                <div className="wh-progress-track">
                  <div
                    className={`wh-progress-fill ${batteryTone}`}
                    style={{ width: `${amr.battery}%` }}
                  />
                </div>
              </div>

              <div className="wh-amr-stats">
                <div>
                  <div className="wh-stat-label">Position (X, Y)</div>
                  <div className="wh-stat-val">
                    ({amr.position.x}, {amr.position.y})
                  </div>
                </div>
                <div>
                  <div className="wh-stat-label">Workload</div>
                  <div className="wh-stat-val">{amr.workload}</div>
                </div>
                <div>
                  <div className="wh-stat-label">Reliability Score</div>
                  <div className="wh-stat-val">{amr.reliability}%</div>
                </div>
                <div>
                  <div className="wh-stat-label">Order</div>
                  <div className="wh-stat-val">
                    {amr.assignedOrderId || '—'}
                  </div>
                </div>
              </div>

              <div style={{ fontSize: 13 }}>
                <div
                  style={{
                    color: '#64748b',
                    fontSize: 11.5,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <span>Assigned Task</span>
                  {amr.assignedTaskStatus && (
                    <span
                      className={`wh-badge ${getTaskStatusBadge(
                        amr.assignedTaskStatus
                      )}`}
                    >
                      {amr.assignedTaskStatus}
                    </span>
                  )}
                </div>
                <div
                  style={{
                    fontWeight: 700,
                    color: amr.assignedTask ? '#0f172a' : '#64748b',
                    marginTop: 4,
                  }}
                >
                  {amr.assignedTask || 'No active task assigned'}
                </div>
                <div style={{ fontSize: 12, color: '#475569' }}>
                  Zone: {amr.targetZone}
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 8,
                  marginTop: 'auto',
                }}
              >
                <button
                  type="button"
                  className="wh-btn wh-btn-outline wh-btn-sm"
                  onClick={() => setSelectedAmrId(amr.id)}
                >
                  <Compass size={14} />
                  <span>Focus Map</span>
                </button>

                {canSimulateMove && (
                  <button
                    type="button"
                    className="wh-btn wh-btn-primary wh-btn-sm"
                    disabled={isMoving}
                    onClick={() => handleSimulateMove(amr)}
                  >
                    {isMoving ? (
                      <>
                        <Loader2 size={14} className="spin" />
                        <span>Moving...</span>
                      </>
                    ) : (
                      <>
                        <Play size={14} />
                        <span>Simulate Movement</span>
                      </>
                    )}
                  </button>
                )}

                {canCompletePicking && (
                  <button
                    type="button"
                    className="wh-btn wh-btn-cyan wh-btn-sm"
                    disabled={isCompleting}
                    onClick={() => handleCompleteTaskPicking(amr)}
                  >
                    {isCompleting ? (
                      <>
                        <Loader2 size={14} className="spin" />
                        <span>Completing...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 size={14} />
                        <span>Complete Picking</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="wh-card">
        <div className="wh-card-header">
          <div>
            <h3 className="wh-card-title">
              2D Warehouse Fleet Floor Map
            </h3>
            <p className="wh-card-subtitle">
              Live rack layout, picking stations, dispatch bay, robot paths, and
              backend coordinates.
            </p>
          </div>
          {selectedAmr && (
            <span className="wh-badge blue">
              <Navigation size={13} />
              <span>
                Focused: {selectedAmr.id} at ({selectedAmr.position.x},{' '}
                {selectedAmr.position.y})
              </span>
            </span>
          )}
        </div>

        <div className="wh-floor-map-wrap">
          <svg
            viewBox="0 0 100 100"
            className="wh-floor-svg"
            role="img"
            aria-label="2D warehouse floor map showing racks, stations, and AMR positions"
          >
            <defs>
              <pattern
                id="wh-grid"
                width="10"
                height="10"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M 10 0 L 0 0 0 10"
                  fill="none"
                  stroke="#e2e8f0"
                  strokeWidth="0.35"
                />
              </pattern>
            </defs>
            <rect width="100" height="100" fill="url(#wh-grid)" />

            {WAREHOUSE_MAP_ZONES.map((zone) => {
              const fillMap = {
                blue: '#eff6ff',
                cyan: '#ecfeff',
                teal: '#f0fdfa',
                slate: '#f1f5f9',
                green: '#ecfdf5',
                indigo: '#eef2ff',
                amber: '#fffbeb',
              };
              const strokeMap = {
                blue: '#93c5fd',
                cyan: '#67e8f9',
                teal: '#5eead4',
                slate: '#cbd5e1',
                green: '#6ee7b7',
                indigo: '#a5b4fc',
                amber: '#fcd34d',
              };
              return (
                <g key={zone.id}>
                  <rect
                    x={zone.x}
                    y={zone.y}
                    width={zone.w}
                    height={zone.h}
                    rx="1.8"
                    fill={fillMap[zone.tone] || '#f8fafc'}
                    stroke={strokeMap[zone.tone] || '#cbd5e1'}
                    strokeWidth="0.5"
                  />
                  <text
                    x={zone.x + 1.8}
                    y={zone.y + 4.2}
                    fontSize="2.5"
                    fontWeight="700"
                    fill="#334155"
                  >
                    {zone.label}
                  </text>
                  {zone.id.startsWith('Z') && (
                    <>
                      <rect
                        x={zone.x + 2}
                        y={zone.y + 7}
                        width={zone.w - 4}
                        height="3"
                        rx="0.6"
                        fill="#ffffff"
                        stroke="#cbd5e1"
                        strokeWidth="0.3"
                      />
                      <rect
                        x={zone.x + 2}
                        y={zone.y + 12}
                        width={zone.w - 4}
                        height="3"
                        rx="0.6"
                        fill="#ffffff"
                        stroke="#cbd5e1"
                        strokeWidth="0.3"
                      />
                      <rect
                        x={zone.x + 2}
                        y={zone.y + 17}
                        width={zone.w - 4}
                        height="3"
                        rx="0.6"
                        fill="#ffffff"
                        stroke="#cbd5e1"
                        strokeWidth="0.3"
                      />
                    </>
                  )}
                </g>
              );
            })}

            {amrs.map((amr) => {
              const meta = AMR_STATE_META[amr.status] || AMR_STATE_META.Idle;
              const px = toMapCoord(amr.position.x);
              const py = toMapCoord(amr.position.y);
              const dx = toMapCoord(amr.destination?.x ?? amr.position.x);
              const dy = toMapCoord(amr.destination?.y ?? amr.position.y);

              const hasDestination =
                amr.destination &&
                (amr.destination.x !== amr.position.x ||
                  amr.destination.y !== amr.position.y);

              return (
                <g key={`path-${amr.id}`}>
                  {hasDestination && amr.status !== 'Failed' && (
                    <>
                      <line
                        x1={px}
                        y1={py}
                        x2={dx}
                        y2={dy}
                        stroke={meta.color}
                        strokeWidth="0.65"
                        strokeDasharray="1.6 1.2"
                      />
                      <circle
                        cx={dx}
                        cy={dy}
                        r="1.4"
                        fill="#ffffff"
                        stroke={meta.color}
                        strokeWidth="0.7"
                      />
                      <text
                        x={dx + 2}
                        y={dy + 0.8}
                        fontSize="2.1"
                        fontWeight="700"
                        fill="#475569"
                      >
                        Dest ({amr.id})
                      </text>
                    </>
                  )}
                </g>
              );
            })}

            {amrs.map((amr) => {
              const meta = AMR_STATE_META[amr.status] || AMR_STATE_META.Idle;
              const isSelected = selectedAmr?.id === amr.id;
              const px = toMapCoord(amr.position.x);
              const py = toMapCoord(amr.position.y);

              return (
                <g
                  key={amr.id}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setSelectedAmrId(amr.id)}
                >
                  {isSelected && (
                    <circle
                      cx={px}
                      cy={py}
                      r="4.2"
                      fill="none"
                      stroke="#2563eb"
                      strokeWidth="0.55"
                      strokeDasharray="1.2 1"
                    />
                  )}
                  <circle
                    cx={px}
                    cy={py}
                    r="2.6"
                    fill={meta.color}
                    stroke="#ffffff"
                    strokeWidth="0.7"
                  />
                  <rect
                    x={px - 5.2}
                    y={py - 6.8}
                    width="10.4"
                    height="3.4"
                    rx="0.9"
                    fill="#0f172a"
                  />
                  <text
                    x={px}
                    y={py - 4.4}
                    textAnchor="middle"
                    fontSize="2.1"
                    fontWeight="800"
                    fill="#ffffff"
                  >
                    {amr.id}
                  </text>
                </g>
              );
            })}
          </svg>

          <div className="wh-map-legend">
            {Object.entries(AMR_STATE_META).map(([state, meta]) => (
              <span key={state} className="wh-legend-item">
                <span
                  className="wh-legend-dot"
                  style={{ background: meta.color }}
                />
                <span>{state}</span>
              </span>
            ))}
            <span className="wh-legend-item">
              <MapPin size={13} color="#2563eb" />
              <span>Dashed Line = Planned Route to Task Target</span>
            </span>
          </div>
        </div>
      </div>

      {selectedAmr && (
        <div className="wh-card">
          <div className="wh-card-header">
            <h3 className="wh-card-title">
              Telemetry Inspector — {selectedAmr.id}
            </h3>
            <span className="wh-badge slate">{selectedAmr.status}</span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, fontSize: 13.5 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <MapPin size={15} color="#2563eb" />
              Coordinates: <strong>({selectedAmr.position.x}, {selectedAmr.position.y})</strong>
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Gauge size={15} color="#0891b2" />
              Workload: <strong>{selectedAmr.workload}</strong>
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <ShieldCheck size={15} color="#059669" />
              Reliability: <strong>{selectedAmr.reliability}%</strong>
            </span>
          </div>
        </div>
      )}
    </>
  );
}
