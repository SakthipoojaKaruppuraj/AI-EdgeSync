import {
  Activity,
  Award,
  BarChart3,
  Bot,
  Boxes,
  CheckCircle2,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import { ANALYTICS_MOCK_DATA } from '../../data/warehouseMockData';

export default function AnalyticsView() {
  const {
    kpis,
    dailyOrders,
    robotUtilization,
    taskCompletionTrends,
    failureRecoveryStats,
  } = ANALYTICS_MOCK_DATA;

  const maxDailyOrders = Math.max(...dailyOrders.map((d) => d.orders), 1);

  const metricCards = [
    {
      label: 'Total Orders Processed',
      value: kpis.totalOrdersProcessed.toLocaleString('en-IN'),
      meta: 'Simulated 30-day cumulative',
      icon: BarChart3,
      tone: 'blue',
    },
    {
      label: 'Avg Order Processing Time',
      value: `${kpis.avgProcessingTimeMin} min`,
      meta: 'Order placed to dispatch bay',
      icon: Clock,
      tone: 'cyan',
    },
    {
      label: 'AMR Utilization',
      value: `${kpis.amrUtilizationPct}%`,
      meta: 'Fleet active duty ratio',
      icon: Bot,
      tone: 'blue',
    },
    {
      label: 'Robot Allocation Success Rate',
      value: `${kpis.allocationSuccessRatePct}%`,
      meta: 'First-round negotiation win',
      icon: Award,
      tone: 'green',
    },
    {
      label: 'Task Completion Rate',
      value: `${kpis.taskCompletionRatePct}%`,
      meta: 'Completed without escalation',
      icon: CheckCircle2,
      tone: 'green',
    },
    {
      label: 'Avg Failure Recovery Time',
      value: `${kpis.avgFailureRecoverySec} sec`,
      meta: 'Detection to task handover',
      icon: ShieldCheck,
      tone: 'orange',
    },
    {
      label: 'Inventory Utilization',
      value: `${kpis.inventoryUtilizationPct}%`,
      meta: 'Active bin & shelf occupancy',
      icon: Boxes,
      tone: 'cyan',
    },
  ];

  return (
    <>
      <div className="wh-section-banner">
        <p className="wh-section-sub">
          Historical performance benchmarks and simulation telemetry (isolated
          from live operational queue).
        </p>
        <span className="wh-mock-pill">
          <Activity size={13} />
          <span>Simulated Analytics Dataset</span>
        </span>
      </div>

      <div className="wh-kpi-grid">
        {metricCards.map((card) => {
          const IconComponent = card.icon;
          return (
            <div key={card.label} className="wh-kpi-card">
              <div>
                <div className="wh-kpi-label">{card.label}</div>
                <div className="wh-kpi-value">{card.value}</div>
                <div className="wh-kpi-meta">{card.meta}</div>
              </div>
              <div className={`wh-kpi-icon ${card.tone}`}>
                <IconComponent size={20} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="wh-grid-2">
        <div className="wh-card">
          <div className="wh-card-header">
            <div>
              <h3 className="wh-card-title">Daily Orders Throughput</h3>
              <p className="wh-card-subtitle">
                Processed orders vs. daily capacity target
              </p>
            </div>
            <div style={{ display: 'flex', gap: 10, fontSize: 12, fontWeight: 600 }}>
              <span style={{ color: '#2563eb' }}>● Orders</span>
              <span style={{ color: '#0891b2' }}>● Target</span>
            </div>
          </div>

          <div className="wh-bar-chart" role="img" aria-label="Daily orders chart">
            {dailyOrders.map((day) => (
              <div key={day.label} className="wh-bar-col">
                <span className="wh-bar-value">{day.orders}</span>
                <div className="wh-bar-track">
                  <div
                    className="wh-bar-fill blue"
                    style={{
                      height: `${Math.round((day.orders / maxDailyOrders) * 100)}%`,
                    }}
                  />
                  <div
                    className="wh-bar-fill cyan"
                    style={{
                      height: `${Math.round((day.target / maxDailyOrders) * 100)}%`,
                    }}
                  />
                </div>
                <span className="wh-bar-label">{day.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="wh-card">
          <div className="wh-card-header">
            <div>
              <h3 className="wh-card-title">Robot Utilization Comparison</h3>
              <p className="wh-card-subtitle">
                Duty cycle, completed picks, and uptime per AMR
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {robotUtilization.map((robot) => (
              <div key={robot.robotId} className="wh-progress-row">
                <div className="wh-progress-head">
                  <span>
                    <strong>{robot.robotId}</strong> · {robot.tasksCompleted} tasks
                  </span>
                  <span>
                    {robot.utilization}% util · {robot.uptime}% uptime
                  </span>
                </div>
                <div className="wh-progress-track">
                  <div
                    className="wh-progress-fill blue"
                    style={{ width: `${robot.utilization}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="wh-grid-2">
        <div className="wh-card">
          <div className="wh-card-header">
            <div>
              <h3 className="wh-card-title">Task Completion Trends (4-Week)</h3>
              <p className="wh-card-subtitle">
                Completion rate and SLA on-time fulfillment progression
              </p>
            </div>
          </div>

          <div className="wh-bar-chart" style={{ height: 170 }}>
            {taskCompletionTrends.map((wk) => (
              <div key={wk.week} className="wh-bar-col">
                <span className="wh-bar-value">{wk.completionRate}%</span>
                <div className="wh-bar-track">
                  <div
                    className="wh-bar-fill green"
                    style={{ height: `${wk.completionRate}%` }}
                    title={`${wk.week} completion: ${wk.completionRate}%`}
                  />
                  <div
                    className="wh-bar-fill cyan"
                    style={{ height: `${wk.onTimeRate}%` }}
                    title={`${wk.week} on-time: ${wk.onTimeRate}%`}
                  />
                </div>
                <span className="wh-bar-label">{wk.week}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="wh-card">
          <div className="wh-card-header">
            <div>
              <h3 className="wh-card-title">Failure Recovery Statistics</h3>
              <p className="wh-card-subtitle">
                Self-healing handover latency by fault category
              </p>
            </div>
          </div>

          <div className="wh-table-wrap">
            <table className="wh-table">
              <thead>
                <tr>
                  <th>Fault Category</th>
                  <th>Incidents</th>
                  <th>Avg Recovery Time</th>
                </tr>
              </thead>
              <tbody>
                {failureRecoveryStats.map((row) => (
                  <tr key={row.category}>
                    <td>
                      <strong>{row.category}</strong>
                    </td>
                    <td>{row.count}</td>
                    <td>
                      <span className="wh-badge green">{row.avgRecoverySec} sec</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
