import { useState } from 'react';
import {
  BatteryCharging,
  Bot,
  Compass,
  Gauge,
  MapPin,
  Navigation,
  ShieldCheck,
  Zap,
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

export default function AmrFleetView({ amrs, onUpdateAmrState }) {
  const [selectedAmrId, setSelectedAmrId] = useState('AMR-01');
  const selectedAmr = amrs.find((a) => a.id === selectedAmrId) || amrs[0];

  return (
    <>
      <div className="wh-grid-3">
        {amrs.map((amr) => {
          const stateMeta = AMR_STATE_META[amr.status] || AMR_STATE_META.Idle;
          const batteryTone = getBatteryColor(amr.battery);
          const isSelected = selectedAmr?.id === amr.id;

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
                    ({amr.position.x}m, {amr.position.y}m)
                  </div>
                </div>
                <div>
                  <div className="wh-stat-label">Workload</div>
                  <div className="wh-stat-val">{amr.workload}%</div>
                </div>
                <div>
                  <div className="wh-stat-label">Reliability Score</div>
                  <div className="wh-stat-val">{amr.reliability}%</div>
                </div>
                <div>
                  <div className="wh-stat-label">Distance Travelled</div>
                  <div className="wh-stat-val">{amr.distanceTravelled} km</div>
                </div>
              </div>

              <div style={{ fontSize: 13 }}>
                <div style={{ color: '#64748b', fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase' }}>
                  Assigned Task
                </div>
                <div style={{ fontWeight: 700, color: '#0f172a', marginTop: 2 }}>
                  {amr.assignedTask}
                </div>
                <div style={{ fontSize: 12, color: '#475569' }}>
                  Target: {amr.targetZone}
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 'auto' }}>
                <button
                  type="button"
                  className="wh-btn wh-btn-outline wh-btn-sm"
                  onClick={() => setSelectedAmrId(amr.id)}
                >
                  <Compass size={14} />
                  <span>Focus Map</span>
                </button>
                <button
                  type="button"
                  className="wh-btn wh-btn-outline wh-btn-sm"
                  onClick={() =>
                    onUpdateAmrState(amr.id, {
                      status: amr.status === 'Charging' ? 'Idle' : 'Charging',
                      assignedTask:
                        amr.status === 'Charging'
                          ? 'Standby at Staging Bay'
                          : 'Docking at Charger',
                      destination: { x: 18, y: 84 },
                    })
                  }
                >
                  <BatteryCharging size={14} />
                  <span>{amr.status === 'Charging' ? 'Set Idle' : 'Charge'}</span>
                </button>
                <select
                  className="wh-select"
                  style={{ height: 30, fontSize: 12 }}
                  value={amr.status}
                  onChange={(e) =>
                    onUpdateAmrState(amr.id, { status: e.target.value })
                  }
                  aria-label={`Change state for ${amr.id}`}
                >
                  {['Idle', 'Busy', 'Picking', 'Charging', 'Failed'].map((st) => (
                    <option key={st} value={st}>
                      State: {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          );
        })}
      </div>

      <div className="wh-card">
        <div className="wh-card-header">
          <div>
            <h3 className="wh-card-title">
              2D Warehouse Fleet Floor Map (Simulated Telemetry)
            </h3>
            <p className="wh-card-subtitle">
              Live rack layout, picking stations, dispatch bay, robot paths, and
              target coordinates.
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
            {/* Grid Lines */}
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

            {/* Warehouse Zones */}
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
                  {/* Simulated rack shelves inside storage zones */}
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

            {/* Robot Paths & Destinations */}
            {amrs.map((amr) => {
              const meta = AMR_STATE_META[amr.status] || AMR_STATE_META.Idle;
              const hasDestination =
                amr.destination &&
                (amr.destination.x !== amr.position.x ||
                  amr.destination.y !== amr.position.y);

              return (
                <g key={`path-${amr.id}`}>
                  {hasDestination && amr.status !== 'Failed' && (
                    <>
                      <line
                        x1={amr.position.x}
                        y1={amr.position.y}
                        x2={amr.destination.x}
                        y2={amr.destination.y}
                        stroke={meta.color}
                        strokeWidth="0.65"
                        strokeDasharray="1.6 1.2"
                      />
                      <circle
                        cx={amr.destination.x}
                        cy={amr.destination.y}
                        r="1.4"
                        fill="#ffffff"
                        stroke={meta.color}
                        strokeWidth="0.7"
                      />
                      <text
                        x={amr.destination.x + 2}
                        y={amr.destination.y + 0.8}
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

            {/* Robot Markers */}
            {amrs.map((amr) => {
              const meta = AMR_STATE_META[amr.status] || AMR_STATE_META.Idle;
              const isSelected = selectedAmr?.id === amr.id;
              return (
                <g
                  key={amr.id}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setSelectedAmrId(amr.id)}
                >
                  {isSelected && (
                    <circle
                      cx={amr.position.x}
                      cy={amr.position.y}
                      r="4.2"
                      fill="none"
                      stroke="#2563eb"
                      strokeWidth="0.55"
                      strokeDasharray="1.2 1"
                    />
                  )}
                  <circle
                    cx={amr.position.x}
                    cy={amr.position.y}
                    r="2.6"
                    fill={meta.color}
                    stroke="#ffffff"
                    strokeWidth="0.7"
                  />
                  <rect
                    x={amr.position.x - 5.2}
                    y={amr.position.y - 6.8}
                    width="10.4"
                    height="3.4"
                    rx="0.9"
                    fill="#0f172a"
                  />
                  <text
                    x={amr.position.x}
                    y={amr.position.y - 4.4}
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
            <span className="wh-badge slate">{selectedAmr.firmware}</span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, fontSize: 13.5 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Zap size={15} color="#2563eb" />
              Speed: <strong>{selectedAmr.speedMps} m/s</strong>
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Gauge size={15} color="#0891b2" />
              Workload: <strong>{selectedAmr.workload}%</strong>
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
