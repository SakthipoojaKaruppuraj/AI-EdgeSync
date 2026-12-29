
import { useState } from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  RotateCcw,
  ShieldAlert,
  Zap,
} from 'lucide-react';

const RECOVERY_STEPS = [
  'Failure simulation requested',
  'Robot marked as Failed',
  'Active task returned to Pending',
  'Available AMRs submit new bids',
  'Winning AMR selected',
  'Task reassigned',
];

export default function FailureRecoveryView({
  incidents = [],
  amrs = [],
  tasks = [],
  onSimulateFailure,
  onResetSimulation,
}) {
  const [selectedRobot, setSelectedRobot] = useState('');
  const [activeStep, setActiveStep] = useState(0);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  // Support both frontend and backend field names.
  const getAssignedRobot = (task) =>
    task.assignedAmr ||
    task.assigned_robot ||
    task.assignedRobot ||
    '';

  const getAmrCode = (amr) =>
    amr.robotCode ||
    amr.robot_code ||
    (typeof amr.id === 'string' ? amr.id : '');

  const getTaskDatabaseId = (task) =>
    task.databaseId ?? task.id ?? null;

  const activeTasks = tasks.filter(
    (task) =>
      getAssignedRobot(task) &&
      ['Assigned', 'In Progress', 'Picking'].includes(task.status)
  );

  const selectedTask = activeTasks.find(
    (task) => getAssignedRobot(task) === selectedRobot
  );

  const handleFailure = async () => {
    if (!selectedRobot || !selectedTask || !onSimulateFailure) {
      setError('Select a robot with an active assigned task.');
      return;
    }

    const databaseTaskId = getTaskDatabaseId(selectedTask);

    if (!databaseTaskId) {
      setError('The selected task does not have a valid database ID.');
      return;
    }

    setRunning(true);
    setError('');
    setResult(null);
    setActiveStep(1);

    try {
      const response = await onSimulateFailure(
        'fail',
        selectedRobot,
        databaseTaskId
      );

      setResult(response || {
        message: 'Recovery request completed.',
      });

      setActiveStep(6);
    } catch (err) {
      setError(
        err.message || 'Failure recovery could not be completed.'
      );
      setActiveStep(0);
    } finally {
      setRunning(false);
    }
  };

  const handleReset = () => {
    setActiveStep(0);
    setResult(null);
    setError('');
    setSelectedRobot('');
    onResetSimulation?.();
  };

  const recoveryWinner =
    result?.recovery?.negotiation?.winner?.robot_code ||
    result?.recovery?.negotiation?.winner?.robotCode ||
    result?.negotiation?.winner?.robot_code ||
    result?.negotiation?.winner?.robotCode ||
    result?.assignment?.robot_code ||
    result?.assignment?.robotCode ||
    result?.winner?.robot_code ||
    result?.winner?.robotCode ||
    null;

  return (
    <>
      <div className="wh-card">
        <div className="wh-card-header">
          <div>
            <h3 className="wh-card-title">
              Autonomous Failure Recovery &amp; Self-Healing
            </h3>
            <p className="wh-card-subtitle">
              Backend-driven failure simulation, task release and AMR
              re-negotiation.
            </p>
          </div>

          <span className="wh-badge green">
            Backend Connected
          </span>
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 10,
            marginBottom: 18,
          }}
        >
          <select
            value={selectedRobot}
            onChange={(event) => setSelectedRobot(event.target.value)}
            disabled={running}
            style={{
              padding: '10px 13px',
              border: '1px solid #cbd5e1',
              borderRadius: 8,
              minWidth: 180,
            }}
          >
            <option value="">Select AMR with active task</option>

            {activeTasks.map((task) => (
              <option
                key={getTaskDatabaseId(task) ?? task.taskId}
                value={getAssignedRobot(task)}
              >
                {getAssignedRobot(task)} — {task.taskId}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="wh-btn wh-btn-danger"
            onClick={handleFailure}
            disabled={running || !selectedTask}
          >
            <Zap size={15} />
            <span>
              {running ? 'Recovering...' : 'Simulate AMR Failure'}
            </span>
          </button>

          <button
            type="button"
            className="wh-btn wh-btn-outline"
            onClick={handleReset}
            disabled={running}
          >
            <RotateCcw size={15} />
            <span>Reset View</span>
          </button>
        </div>

        {selectedTask && (
          <p
            style={{
              fontSize: 13,
              color: '#475569',
              marginBottom: 15,
            }}
          >
            Selected task: <strong>{selectedTask.taskId}</strong>
            {' · '}Order: <strong>{selectedTask.orderId || selectedTask.order_number || '—'}</strong>
            {' · '}Robot: <strong>{selectedRobot}</strong>
          </p>
        )}

        <div className="wh-flow-steps">
          {RECOVERY_STEPS.map((step, index) => {
            const number = index + 1;
            const done = activeStep >= number;
            const current = activeStep === number;

            return (
              <div
                key={step}
                className={`wh-flow-step ${
                  done ? 'is-done' : current ? 'is-active' : ''
                }`}
              >
                <span className="wh-flow-step-num">
                  Stage 0{number}
                </span>

                <span className="wh-flow-step-title">
                  {step}
                </span>
              </div>
            );
          })}
        </div>

        <div
          style={{
            padding: '13px 15px',
            marginTop: 16,
            borderRadius: 10,
            background: error
              ? '#fef2f2'
              : result
                ? '#ecfdf5'
                : '#f8fafc',
            border: `1px solid ${
              error
                ? '#fecaca'
                : result
                  ? '#a7f3d0'
                  : '#e2e8f0'
            }`,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            fontSize: 13.5,
          }}
        >
          {error ? (
            <>
              <AlertOctagon size={18} color="#dc2626" />
              <span>{error}</span>
            </>
          ) : result ? (
            <>
              <CheckCircle2 size={18} color="#059669" />
              <span>
                Backend recovery completed.{' '}
                {recoveryWinner
                  ? `Task reassigned to ${recoveryWinner}.`
                  : 'Check the task and AMR status for the updated assignment.'}
              </span>
            </>
          ) : (
            <>
              <ShieldAlert size={18} color="#64748b" />
              <span>
                Select an AMR currently handling an active task to test
                backend failure recovery.
              </span>
            </>
          )}
        </div>
      </div>

      <div className="wh-card">
        <div className="wh-card-header">
          <div>
            <h3 className="wh-card-title">Current AMR Status</h3>
            <p className="wh-card-subtitle">
              Live robot information from the warehouse backend.
            </p>
          </div>
        </div>

        <div className="wh-table-wrap">
          <table className="wh-table">
            <thead>
              <tr>
                <th>AMR</th>
                <th>Status</th>
                <th>Battery</th>
                <th>Workload</th>
                <th>Assigned Task</th>
              </tr>
            </thead>

            <tbody>
              {amrs.map((amr) => {
                const robotCode = getAmrCode(amr);

                const task = tasks.find(
                  (item) =>
                    getAssignedRobot(item) === robotCode &&
                    ['Assigned', 'In Progress', 'Picking'].includes(
                      item.status
                    )
                );

                return (
                  <tr key={robotCode || amr.id}>
                    <td>
                      <strong>{robotCode || 'Unknown AMR'}</strong>
                    </td>

                    <td>{amr.status}</td>

                    <td>
                      {amr.battery ?? amr.battery_level ?? '—'}%
                    </td>

                    <td>{amr.workload ?? 0}</td>

                    <td>{task?.taskId || task?.task_number || '—'}</td>
                  </tr>
                );
              })}

              {amrs.length === 0 && (
                <tr>
                  <td colSpan="5" style={{ textAlign: 'center', padding: 20 }}>
                    No AMR data available.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="wh-card">
        <div className="wh-card-header">
          <div>
            <h3 className="wh-card-title">
              Failure Monitoring &amp; Recovery Log
            </h3>
            <p className="wh-card-subtitle">
              Recorded recovery events.
            </p>
          </div>

          <span className="wh-badge slate">
            <ShieldAlert size={13} />
            <span>{incidents.length} events</span>
          </span>
        </div>

        <div className="wh-table-wrap">
          <table className="wh-table">
            <thead>
              <tr>
                <th>Incident ID</th>
                <th>Failed AMR</th>
                <th>Failure Type</th>
                <th>Detection Time</th>
                <th>Affected Task</th>
                <th>Recovery Status</th>
                <th>Reassigned Robot</th>
              </tr>
            </thead>

            <tbody>
              {incidents.map((incident) => (
                <tr key={incident.incidentId}>
                  <td>
                    <strong>{incident.incidentId}</strong>
                  </td>

                  <td>
                    <span className="wh-badge red">
                      {incident.failedAmr}
                    </span>
                  </td>

                  <td>{incident.failureType}</td>

                  <td>{incident.detectionTime}</td>

                  <td>{incident.affectedTask}</td>

                  <td>
                    <span
                      className={`wh-badge ${
                        incident.recoveryStatus === 'Recovered'
                          ? 'green'
                          : 'orange'
                      }`}
                    >
                      {incident.recoveryStatus}
                    </span>
                  </td>

                  <td>{incident.reassignedRobot || '—'}</td>
                </tr>
              ))}

              {incidents.length === 0 && (
                <tr>
                  <td
                    colSpan="7"
                    style={{
                      textAlign: 'center',
                      padding: 20,
                    }}
                  >
                    No recovery incidents recorded in this session.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
