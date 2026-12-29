
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  GitCompareArrows,
  Play,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { fetchAmrBids } from '../../services/api';

const NEGOTIATION_STEPS = [
  { num: 1, title: 'Task Created' },
  { num: 2, title: 'Agents Evaluate Task' },
  { num: 3, title: 'AMRs Submit Proposals' },
  { num: 4, title: 'System Compares Scores' },
  { num: 5, title: 'Highest Score Wins' },
  { num: 6, title: 'Task Assigned' },
];

export default function TaskNegotiationView({
  tasks = [],
  amrs = [],
  onAssignTaskToAmr,
}) {
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [flowStep, setFlowStep] = useState(1);
  const [bidsState, setBidsState] = useState({
    taskId: '',
    bids: [],
    error: '',
  });
  const [bidsRefreshTick, setBidsRefreshTick] = useState(0);
  const [negotiating, setNegotiating] = useState(false);
  const [actionError, setActionError] = useState('');

  const selectedTask =
    tasks.find((task) => String(task.taskId) === String(selectedTaskId)) ||
    tasks[0];

  const activeTaskId = selectedTask ? String(selectedTask.taskId) : '';
  const bids = useMemo(
    () => (activeTaskId && bidsState.taskId === activeTaskId ? bidsState.bids : []),
    [activeTaskId, bidsState]
  );
  const loadingBids = Boolean(activeTaskId) && bidsState.taskId !== activeTaskId;
  const error = actionError || (bidsState.taskId === activeTaskId ? bidsState.error : '');

  const loadBids = useCallback(async (taskId) => {
    if (!taskId) return;

    try {
      const result = await fetchAmrBids(taskId);
      setBidsState({
        taskId: String(taskId),
        bids: result?.bids || [],
        error: '',
      });
    } catch (err) {
      setBidsState({
        taskId: String(taskId),
        bids: [],
        error: err.message || 'Unable to load backend bids.',
      });
    }
  }, []);

  useEffect(() => {
    if (!activeTaskId) return;
    const controller = new AbortController();

    fetchAmrBids(activeTaskId, { signal: controller.signal })
      .then((result) => {
        setBidsState({
          taskId: activeTaskId,
          bids: result?.bids || [],
          error: '',
        });
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setBidsState({
            taskId: activeTaskId,
            bids: [],
            error: err.message || 'Unable to load backend bids.',
          });
        }
      });

    return () => controller.abort();
  }, [activeTaskId, bidsRefreshTick]);

  const proposals = useMemo(() => {
    return bids
      .map((bid) => {
        const robot = amrs.find(
          (amr) => amr.id === bid.robot_code
        );

        return {
          amrId: bid.robot_code,
          status: robot?.status || 'Unknown',
          battery: Number(bid.battery_at_bid ?? 0),
          distance: Number(bid.estimated_distance ?? 0),
          workload: Number(bid.workload_at_bid ?? 0),
          reliability: robot?.reliability,
          score: Number(bid.bid_score ?? 0),
          bidStatus: bid.bid_status,
          isWinner: String(bid.bid_status).toLowerCase() === 'won',
          isRejected: String(bid.bid_status).toLowerCase() === 'rejected',
        };
      })
      .sort((a, b) => b.score - a.score);
  }, [bids, amrs]);

  const winner = proposals.find((proposal) => proposal.isWinner);

  const eligibleAmrs = amrs.filter(
    (amr) => amr.status === 'Idle' && Number(amr.battery) >= 20
  );

  const handleSelectTask = (task) => {
    setSelectedTaskId(String(task.taskId));
    setActionError('');
    setFlowStep(task.status === 'Assigned' ? 6 : 1);
  };

  const handleNegotiate = async () => {
    if (!selectedTask || selectedTask.status !== 'Pending') return;

    if (eligibleAmrs.length === 0) {
      setActionError('No eligible Idle AMR is currently available.');
      return;
    }

    if (!onAssignTaskToAmr) {
      setActionError('Backend negotiation handler is unavailable.');
      return;
    }

    setNegotiating(true);
    setActionError('');
    setFlowStep(2);

    try {
      await onAssignTaskToAmr(
        selectedTask.taskId,
        null,
        selectedTask
      );

      await loadBids(selectedTask.taskId);
      setFlowStep(6);
    } catch (err) {
      setActionError(err.message || 'AMR negotiation failed.');
      setFlowStep(1);
    } finally {
      setNegotiating(false);
    }
  };

  const runNegotiationAnimation = () => {
    setFlowStep(1);
    [2, 3, 4, 5, 6].forEach((step, index) => {
      setTimeout(() => setFlowStep(step), (index + 1) * 350);
    });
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
              Backend negotiation using battery, distance, workload and reliability.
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
          {NEGOTIATION_STEPS.map((step) => (
            <div
              key={step.num}
              className={`wh-flow-step ${
                step.num < flowStep
                  ? 'is-done'
                  : step.num === flowStep
                    ? 'is-active'
                    : ''
              }`}
            >
              <span className="wh-flow-step-num">Step 0{step.num}</span>
              <span className="wh-flow-step-title">{step.title}</span>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <button
            type="button"
            className="wh-btn wh-btn-outline"
            onClick={runNegotiationAnimation}
          >
            <Play size={15} />
            <span>Replay Protocol</span>
          </button>

          <button
            type="button"
            className="wh-btn wh-btn-primary"
            disabled={
              !selectedTask ||
              selectedTask.status !== 'Pending' ||
              negotiating ||
              eligibleAmrs.length === 0
            }
            onClick={handleNegotiate}
          >
            <CheckCircle2 size={15} />
            <span>
              {negotiating
                ? 'Negotiating...'
                : selectedTask?.status === 'Assigned'
                  ? `Assigned to ${selectedTask.assignedAmr || 'AMR'}`
                  : eligibleAmrs.length === 0
                    ? 'No Eligible Idle AMR'
                    : 'Negotiate and Assign AMR'}
            </span>
          </button>
        </div>

        {error && (
          <p style={{ color: '#dc2626', marginTop: 12 }}>
            {error}
          </p>
        )}

        {winner && (
          <p style={{ color: '#047857', marginTop: 12 }}>
            Backend winner: <strong>{winner.amrId}</strong> — Score:{' '}
            <strong>{winner.score.toFixed(2)}</strong>
          </p>
        )}
      </div>

      <div className="wh-grid-asymmetric">
        <div className="wh-card">
          <div className="wh-card-header">
            <div>
              <h3 className="wh-card-title">Picking Tasks</h3>
              <p className="wh-card-subtitle">
                Select a task to inspect its actual backend proposals.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {tasks.map((task) => {
              const isSelected =
                String(task.taskId) === String(selectedTask?.taskId);

              return (
                <button
                  key={task.taskId}
                  type="button"
                  onClick={() => handleSelectTask(task)}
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
                      {task.pickupZone}
                    </div>
                  </div>

                  <span
                    className={`wh-badge ${
                      task.status === 'Assigned' ? 'green' : 'orange'
                    }`}
                  >
                    {task.status === 'Assigned'
                      ? `Assigned (${task.assignedAmr || 'AMR'})`
                      : task.status}
                  </span>
                </button>
              );
            })}

            {tasks.length === 0 && <p>No picking tasks available.</p>}
          </div>
        </div>

        <div className="wh-card">
          <div className="wh-card-header">
            <div>
              <h3 className="wh-card-title">AMR Agents</h3>
              <p className="wh-card-subtitle">
                Current backend robot status.
              </p>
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
                    Battery {amr.battery}% · Load {amr.workload}% · Reliability{' '}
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
                Backend Bid Comparison — {selectedTask.taskId}
              </h3>
              <p className="wh-card-subtitle">
                Order: {selectedTask.orderId}
              </p>
            </div>

            <button
              type="button"
              className="wh-btn wh-btn-outline wh-btn-sm"
              onClick={() => setBidsRefreshTick((t) => t + 1)}
              disabled={loadingBids}
            >
              <RotateCcw size={13} />
              <span>{loadingBids ? 'Loading...' : 'Refresh Bids'}</span>
            </button>
          </div>

          <div className="wh-table-wrap">
            <table className="wh-table">
              <thead>
                <tr>
                  <th>AMR Agent</th>
                  <th>Status</th>
                  <th>Battery</th>
                  <th>Distance</th>
                  <th>Workload</th>
                  <th>Reliability</th>
                  <th>Backend Score</th>
                  <th>Outcome</th>
                </tr>
              </thead>

              <tbody>
                {proposals.map((proposal) => (
                  <tr
                    key={proposal.amrId}
                    className={proposal.isWinner ? 'wh-winner-row' : ''}
                  >
                    <td><strong>{proposal.amrId}</strong></td>
                    <td>{proposal.status}</td>
                    <td>{proposal.battery}%</td>
                    <td>{proposal.distance.toFixed(2)} m</td>
                    <td>{proposal.workload}</td>
                    <td>
                      {proposal.reliability != null
                        ? `${proposal.reliability}%`
                        : '—'}
                    </td>
                    <td>
                      <strong>{proposal.score.toFixed(2)}</strong>
                    </td>
                    <td>
                      {proposal.isWinner ? (
                        <span className="wh-badge green">
                          <Award size={13} />
                          <span>Winning Robot</span>
                        </span>
                      ) : (
                        <span className="wh-badge red">
                          <XCircle size={13} />
                          <span>
                            {proposal.isRejected ? 'Rejected' : proposal.bidStatus}
                          </span>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}

                {!loadingBids && proposals.length === 0 && (
                  <tr>
                    <td colSpan="8" style={{ textAlign: 'center', padding: 20 }}>
                      No backend bids recorded for this task yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
