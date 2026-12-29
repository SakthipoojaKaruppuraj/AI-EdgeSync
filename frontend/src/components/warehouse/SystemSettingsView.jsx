import { useState } from 'react';
import { Check, RotateCcw, Save, Sliders } from 'lucide-react';
import { NEGOTIATION_WEIGHTS } from '../../data/warehouseMockData';

export default function SystemSettingsView({
  settings,
  onSaveSettings,
  onResetAllMockData,
}) {
  const [expiryWarningDays, setExpiryWarningDays] = useState(
    settings.expiryWarningDays
  );
  const [autoRecoveryEnabled, setAutoRecoveryEnabled] = useState(
    settings.autoRecoveryEnabled
  );
  const [telemetryIntervalSec, setTelemetryIntervalSec] = useState(
    settings.telemetryIntervalSec
  );
  const [savedBanner, setSavedBanner] = useState(false);

  const handleSave = (e) => {
    e.preventDefault();
    onSaveSettings({
      expiryWarningDays: Number(expiryWarningDays) || 30,
      autoRecoveryEnabled,
      telemetryIntervalSec: Number(telemetryIntervalSec) || 2,
    });
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 2200);
  };

  return (
    <div className="wh-grid-2">
      <form className="wh-card" onSubmit={handleSave}>
        <div className="wh-card-header">
          <div>
            <h3 className="wh-card-title">Warehouse Automation Policies</h3>
            <p className="wh-card-subtitle">
              Configure frontend simulation thresholds for FEFO and self-healing
            </p>
          </div>
          <Sliders size={18} color="#2563eb" />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13.5, fontWeight: 600 }}>
            FEFO Expiring-Soon Warning Threshold (Days)
            <input
              type="number"
              min={7}
              max={120}
              className="wh-input"
              value={expiryWarningDays}
              onChange={(e) => setExpiryWarningDays(e.target.value)}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13.5, fontWeight: 600 }}>
            Telemetry Heartbeat Interval (Seconds)
            <select
              className="wh-select"
              value={telemetryIntervalSec}
              onChange={(e) => setTelemetryIntervalSec(Number(e.target.value))}
            >
              <option value={1}>1 second (High-Frequency Edge)</option>
              <option value={2}>2 seconds (Standard Mesh)</option>
              <option value={5}>5 seconds (Low-Bandwidth)</option>
            </select>
          </label>

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '12px 14px',
              borderRadius: 10,
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              fontSize: 13.5,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <span>Enable Autonomous Self-Healing Reassignment</span>
            <input
              type="checkbox"
              checked={autoRecoveryEnabled}
              onChange={(e) => setAutoRecoveryEnabled(e.target.checked)}
              style={{ width: 18, height: 18 }}
            />
          </label>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 6 }}>
            <button type="submit" className="wh-btn wh-btn-primary">
              {savedBanner ? <Check size={15} /> : <Save size={15} />}
              <span>{savedBanner ? 'Preferences Applied' : 'Save Settings'}</span>
            </button>
            <button
              type="button"
              className="wh-btn wh-btn-outline"
              onClick={onResetAllMockData}
            >
              <RotateCcw size={15} />
              <span>Reset All Mock Data</span>
            </button>
          </div>
        </div>
      </form>

      <div className="wh-card">
        <div className="wh-card-header">
          <div>
            <h3 className="wh-card-title">Multi-AMR Negotiation Weights</h3>
            <p className="wh-card-subtitle">
              Fixed project evaluation formula used in Task Negotiation
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {[
            { label: 'Battery Reserve Weight', val: NEGOTIATION_WEIGHTS.battery * 100, tone: 'green' },
            { label: 'Path Distance Weight', val: NEGOTIATION_WEIGHTS.distance * 100, tone: 'blue' },
            { label: 'Current Workload Weight', val: NEGOTIATION_WEIGHTS.workload * 100, tone: 'cyan' },
            { label: 'Historical Reliability Weight', val: NEGOTIATION_WEIGHTS.reliability * 100, tone: 'orange' },
          ].map((w) => (
            <div key={w.label} className="wh-progress-row">
              <div className="wh-progress-head">
                <span>{w.label}</span>
                <strong>{w.val}%</strong>
              </div>
              <div className="wh-progress-track">
                <div
                  className={`wh-progress-fill ${w.tone}`}
                  style={{ width: `${w.val}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        <div
          style={{
            marginTop: 18,
            padding: '12px 14px',
            borderRadius: 10,
            background: '#eff6ff',
            border: '1px solid #bfdbfe',
            fontSize: 13,
            color: '#1e3a8a',
          }}
        >
          <strong>Integration Mode:</strong> Dashboard currently runs on
          centralized frontend mock state (<code>warehouseMockData.js</code>) and
          is isolated from backend REST and Socket.IO endpoints until integration
          phase.
        </div>
      </div>
    </div>
  );
}
