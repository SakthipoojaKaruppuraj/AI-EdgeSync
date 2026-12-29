import { useEffect, useRef, useState } from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  RotateCcw,
  ShieldAlert,
  Zap,
} from 'lucide-react';

const RECOVERY_TIMELINE_STEPS = [
  {
    step: 1,
    title: 'AMR-02 Fails Mid-Task',
    detail: 'AMR-02 experiences Drive Motor Overcurrent while fulfilling TSK-409 (ORD-9043).',
  },
  {
    step: 2,
    title: 'Watchdog Detects Failure',
    detail: 'EdgeSync Heartbeat Monitor flags AMR-02 offline within 1.1s.',
  },
  {
    step: 3,
    title: 'Affected Task Released',
    detail: 'TSK-409 state unlocked and returned to the decentralized task pool.',
  },
  {
    step: 4,
    title: 'Available AMRs Bid',
    detail: 'AMR-01 (Score 79.4) and AMR-03 (Score 91.8) submit recovery proposals.',
  },
  {
    step: 5,
    title: 'AMR-03 Wins Negotiation',
    detail: 'AMR-03 selected via highest battery (92%) and lowest workload (14%).',
  },
  {
    step: 6,
    title: 'Task Automatically Reassigned',
    detail: 'TSK-409 (ORD-9043) handed over to AMR-03 with zero manual intervention.',
  },
];

export default function FailureRecoveryView({
  incidents,
  amrs,
  onSimulateFailure,
  onResetSimulation,
}) {
  const [activeStep, setActiveStep] = useState(0);
  const [simRunning, setSimRunning] = useState(false);
  const timersRef = useRef([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => clearTimeout(id));
    };
  }, []);

  const amr02Failed = amrs.find((a) => a.id === 'AMR-02')?.status === 'Failed';

  const handleTriggerSimulation = () => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];

    setSimRunning(true);
    setActiveStep(1);

    // Step 1 immediately marks AMR-02 as Failed in mock state
    onSimulateFailure('fail');

    [2, 3, 4, 5, 6].forEach((stepNum, idx) => {
      const id = setTimeout(() => {
        setActiveStep(stepNum);
        if (stepNum === 6) {
          onSimulateFailure('recover');
          setSimRunning(false);
        }
      }, (idx + 1) * 650);
      timersRef.current.push(id);
    });
  };

  const handleReset = () => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];
    setSimRunning(false);
    setActiveStep(0);
    onResetSimulation();
  };

  return (
    <>
      <div className="wh-card">
        <div className="wh-card-header">
          <div>
            <h3 className="wh-card-title">
              Autonomous Failure Recovery &amp; Self-Healing Workflow
            </h3>
            <p className="wh-card-subtitle">
              Demonstrates automatic fault detection, task release, decentralized
              re-bidding, and zero-downtime task handover (frontend mock state).
            </p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <button
              type="button"
              className="wh-btn wh-btn-danger"
              onClick={handleTriggerSimulation}
              disabled={simRunning}
            >
              <Zap size={15} />
              <span>
                {simRunning ? 'Simulating Self-Healing...' : 'Simulate AMR Failure'}
              </span>
            </button>
            <button
              type="button"
              className="wh-btn wh-btn-outline"
              onClick={handleReset}
            >
              <RotateCcw size={15} />
              <span>Reset Simulation</span>
            </button>
          </div>
        </div>

        <div className="wh-flow-steps">
          {RECOVERY_TIMELINE_STEPS.map((item) => {
            const isDone = activeStep > item.step || (activeStep === 6 && item.step === 6);
            const isCurrent = activeStep === item.step && activeStep !== 6;
            const isAlert = item.step === 1 && activeStep >= 1;

            return (
              <div
                key={item.step}
                className={`wh-flow-step ${
                  isDone
                    ? 'is-done'
                    : isCurrent
                      ? isAlert
                        ? 'is-alert'
                        : 'is-active'
                      : ''
                }`}
              >
                <span className="wh-flow-step-num">Stage 0{item.step}</span>
                <span className="wh-flow-step-title">{item.title}</span>
                <p style={{ fontSize: 11.5, color: '#475569', marginTop: 2 }}>
                  {item.detail}
                </p>
              </div>
            );
          })}
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 12,
            padding: '12px 14px',
            borderRadius: 10,
            background: amr02Failed ? '#fef2f2' : '#f8fafc',
            border: amr02Failed ? '1px solid #fecaca' : '1px solid #e2e8f0',
            fontSize: 13.5,
          }}
        >
          {amr02Failed ? (
            <>
              <AlertOctagon size={18} color="#dc2626" />
              <span>
                <strong>Live Mock State:</strong> AMR-02 is marked{' '}
                <strong>Failed</strong>.{' '}
                {activeStep === 6
                  ? 'Task TSK-409 (ORD-9043) has been automatically reassigned to AMR-03!'
                  : 'Self-healing negotiation is currently executing...'}
              </span>
            </>
          ) : (
            <>
              <CheckCircle2 size={18} color="#059669" />
              <span>
                Click <strong>Simulate AMR Failure</strong> to watch AMR-02 fail
                mid-task and see AMR-03 win the automated recovery negotiation.
              </span>
            </>
          )}
        </div>
      </div>

      <div className="wh-card">
        <div className="wh-card-header">
          <div>
            <h3 className="wh-card-title">Failure Monitoring &amp; Recovery Log</h3>
            <p className="wh-card-subtitle">
              Historical and simulated autonomous robot recovery incidents
            </p>
          </div>
          <span className="wh-badge slate">
            <ShieldAlert size={13} />
            <span>{incidents.length} recorded events</span>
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
              {incidents.map((inc) => (
                <tr key={inc.incidentId}>
                  <td>
                    <strong>{inc.incidentId}</strong>
                  </td>
                  <td>
                    <span className="wh-badge red">{inc.failedAmr}</span>
                  </td>
                  <td>{inc.failureType}</td>
                  <td>{inc.detectionTime}</td>
                  <td>{inc.affectedTask}</td>
                  <td>
                    <span
                      className={`wh-badge ${
                        inc.recoveryStatus === 'Recovered' ? 'green' : 'orange'
                      }`}
                    >
                      {inc.recoveryStatus}
                      {inc.recoveryDurationSec
                        ? ` (${inc.recoveryDurationSec}s)`
                        : ''}
                    </span>
                  </td>
                  <td>
                    {inc.reassignedRobot ? (
                      <span className="wh-badge cyan">{inc.reassignedRobot}</span>
                    ) : (
                      <span style={{ color: '#94a3b8' }}>Negotiating...</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
