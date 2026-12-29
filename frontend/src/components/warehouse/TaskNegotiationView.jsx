import { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  GitCompareArrows,
  Play,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { NEGOTIATION_WEIGHTS } from '../../data/warehouseMockData';

const NEGOTIATION_STEPS = [
  { num: 1, title: 'Task Created' },
  { num: 2, title: 'Agents Evaluate Task' },
  { num: 3, title: 'AMRs Submit Proposals' },
  { num: 4, title: 'System Compares Scores' },
  { num: 5, title: 'Highest Score Wins' },
  { num: 6, title: 'Task Assigned' },
];

function computeProposal(amr, task) {
  const dx = amr.position.x - task.destinationPos.x;
  const dy = amr.position.y - task.destinationPos.y;
  const distanceMeters = Math.round(Math.hypot(dx, dy) * 10) / 10;

  // Normalize distance (closer = higher score, max 100m scale)
  const distanceScore = Math.max(0, Math.min(100, 100 - distanceMeters * 1.1));
  const batteryScore = amr.battery;
  const workloadScore = Math.max(0, 100 - amr.workload);
  const reliabilityScore = amr.reliability;

  const isEligible = amr.status !== 'Failed' && amr.status !== 'Charging';

  const finalScore = isEligible
    ? Math.round(
        (batteryScore * NEGOTIATION_WEIGHTS.battery +
          distanceScore * NEGOTIATION_WEIGHTS.distance +
          workloadScore * NEGOTIATION_WEIGHTS.workload +
          reliabilityScore * NEGOTIATION_WEIGHTS.reliability) *
          10
      ) / 10
    : 0;

  return {
    amrId: amr.id,
    status: amr.status,
    battery: amr.battery,
    distanceMeters,
    distanceScore: Math.round(distanceScore),
    workload: amr.workload,
    reliability: amr.reliability,
    isEligible,
    finalScore,
  };
}

export default function TaskNegotiationView({
  tasks,
  amrs,
  onAssignTaskToAmr,
}) {
  const [selectedTaskId, setSelectedTaskId] = useState(tasks[0]?.taskId || '');
  const [flowStep, setFlowStep] = useState(5);

  const selectedTask =
    tasks.find((t) => t.taskId === selectedTaskId) || tasks[0];

  const proposals = useMemo(() => {
    if (!selectedTask) return [];
    const list = amrs.map((amr) => computeProposal(amr, selectedTask));
    const eligibleSorted = [...list]
      .filter((p) => p.isEligible)
      .sort((a, b) => b.finalScore - a.finalScore);
    const winnerId = eligibleSorted[0]?.amrId || null;

    return list
      .map((p) => ({
        ...p,
        isWinner: p.amrId === winnerId && p.isEligible,
        rejectionReason: !p.isEligible
          ? `Ineligible (${p.status})`
          : p.amrId !== winnerId
            ? 'Outscored by winning proposal'
            : '',
      }))
      .sort((a, b) => b.finalScore - a.finalScore);
  }, [amrs, selectedTask]);

  const winner = proposals.find((p) => p.isWinner);

  const runNegotiationAnimation = () => {
    setFlowStep(1);
    [2, 3, 4, 5].forEach((step, idx) => {
      setTimeout(() => setFlowStep(step), (idx + 1) * 350);
    });
  };

  const handleConfirmAssignment = () => {
    if (!selectedTask || !winner) return;
    setFlowStep(6);
    onAssignTaskToAmr(selectedTask.taskId, winner.amrId, selectedTask);
  };

  return (
    <>
      <div className="wh-card">
        <div className="wh-card-header">
          <div>
            <h3 className="wh-card-title">
              Decentralized Multi-AMR Bidding Weights
            </h3>
            <p className="wh-card-subtitle">
              Composite score computed autonomously across eligible warehouse
              agents.
            </p>
          </div>
          <div className="wh-weights-strip">
            <span className="wh-weight-pill">Battery: 35%</span>
            <span className="wh-weight-pill">Distance: 25%</span>
            <span className="wh-weight-pill">Workload: 20%</span>
            <span className="wh-weight-pill">Reliability: 20%</span>
          </div>
        </div>

        <div className="wh-flow-steps">
          {NEGOTIATION_STEPS.map((step) => {
            const isDone = step.num < flowStep;
            const isCurrent = step.num === flowStep;
            return (
              <div
                key={step.num}
                className={`wh-flow-step ${
                  isDone ? 'is-done' : isCurrent ? 'is-active' : ''
                }`}
              >
                <span className="wh-flow-step-num">Step 0{step.num}</span>
                <span className="wh-flow-step-title">{step.title}</span>
              </div>
            );
          })}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <button
            type="button"
            className="wh-btn wh-btn-outline"
            onClick={runNegotiationAnimation}
          >
            <Play size={15} />
            <span>Replay Negotiation Protocol</span>
          </button>
          <button
            type="button"
            className="wh-btn wh-btn-primary"
            disabled={!winner || selectedTask?.status === 'Assigned'}
            onClick={handleConfirmAssignment}
          >
            <CheckCircle2 size={15} />
            <span>
              {selectedTask?.status === 'Assigned'
                ? `Assigned to ${selectedTask.assignedAmr}`
                : winner
                  ? `Assign Task to Winner (${winner.amrId})`
                  : 'No Eligible AMR'}
            </span>
          </button>
        </div>
      </div>

      <div className="wh-grid-asymmetric">
        <div className="wh-card">
          <div className="wh-card-header">
            <div>
              <h3 className="wh-card-title">Pending Picking Tasks</h3>
              <p className="wh-card-subtitle">
                Select a task to inspect agent proposals and winning bid
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {tasks.map((task) => {
              const isSelected = task.taskId === selectedTask?.taskId;
              return (
                <button
                  key={task.taskId}
                  type="button"
                  onClick={() => {
                    setSelectedTaskId(task.taskId);
                    setFlowStep(task.status === 'Assigned' ? 6 : 5);
                  }}
                  style={{
                    textAlign: 'left',
                    padding: '13px 15px',
                    borderRadius: 11,
                    border: isSelected
                      ? '1.5px solid #2563eb'
                      : '1px solid #e2e8f0',
                    background: isSelected ? '#eff6ff' : '#ffffff',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 14 }}>
                      {task.taskId} • {task.orderId}
                    </div>
                    <div style={{ fontSize: 13, color: '#334155', marginTop: 2 }}>
                      {task.product}
                    </div>
                    <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                      {task.pickupZone} · Target ({task.destinationPos.x}m,{' '}
                      {task.destinationPos.y}m)
                    </div>
                  </div>

                  <span
                    className={`wh-badge ${
                      task.status === 'Assigned' ? 'green' : 'orange'
                    }`}
                  >
                    {task.status === 'Assigned'
                      ? `Assigned (${task.assignedAmr})`
                      : task.priority}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="wh-card">
          <div className="wh-card-header">
            <div>
              <h3 className="wh-card-title">Available AMR Agents</h3>
              <p className="wh-card-subtitle">Current capability snapshot</p>
            </div>
            <GitCompareArrows size={18} color="#2563eb" />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {amrs.map((amr) => (
              <div
                key={amr.id}
                style={{
                  padding: '11px 13px',
                  borderRadius: 10,
                  border: '1px solid #e2e8f0',
                  background: '#f8fafc',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div>
                  <div style={{ fontWeight: 700 }}>{amr.id}</div>
                  <div style={{ fontSize: 12, color: '#64748b' }}>
                    Battery {amr.battery}% · Load {amr.workload}% · Rel{' '}
                    {amr.reliability}%
                  </div>
                </div>
                <span
                  className={`wh-badge ${
                    amr.status === 'Failed'
                      ? 'red'
                      : amr.status === 'Idle'
                        ? 'green'
                        : 'blue'
                  }`}
                >
                  {amr.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {selectedTask && (
        <div className="wh-card">
          <div className="wh-card-header">
            <div>
              <h3 className="wh-card-title">
                Bid Comparison Table — {selectedTask.taskId} ({selectedTask.orderId})
              </h3>
              <p className="wh-card-subtitle">
                Destination ({selectedTask.destinationPos.x}m,{' '}
                {selectedTask.destinationPos.y}m) in {selectedTask.pickupZone}
              </p>
            </div>
            <button
              type="button"
              className="wh-btn wh-btn-outline wh-btn-sm"
              onClick={() => setFlowStep(5)}
            >
              <RotateCcw size={13} />
              <span>Recalculate</span>
            </button>
          </div>

          <div className="wh-table-wrap">
            <table className="wh-table">
              <thead>
                <tr>
                  <th>AMR Agent</th>
                  <th>Status</th>
                  <th>Battery (35%)</th>
                  <th>Distance to Target (25%)</th>
                  <th>Workload (20%)</th>
                  <th>Reliability (20%)</th>
                  <th>Final Score</th>
                  <th>Outcome</th>
                </tr>
              </thead>
              <tbody>
                {proposals.map((p) => (
                  <tr
                    key={p.amrId}
                    className={p.isWinner ? 'wh-winner-row' : ''}
                  >
                    <td>
                      <strong>{p.amrId}</strong>
                    </td>
                    <td>{p.status}</td>
                    <td>{p.battery}%</td>
                    <td>
                      {p.distanceMeters} m{' '}
                      <span style={{ color: '#64748b', fontSize: 12 }}>
                        (score {p.distanceScore})
                      </span>
                    </td>
                    <td>{p.workload}%</td>
                    <td>{p.reliability}%</td>
                    <td>
                      <strong style={{ fontSize: 15 }}>
                        {p.isEligible ? p.finalScore : 'N/A'}
                      </strong>
                    </td>
                    <td>
                      {p.isWinner ? (
                        <span className="wh-badge green">
                          <Award size={13} />
                          <span>Winning Robot</span>
                        </span>
                      ) : (
                        <span className="wh-badge red">
                          <XCircle size={13} />
                          <span>Rejected ({p.rejectionReason})</span>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
