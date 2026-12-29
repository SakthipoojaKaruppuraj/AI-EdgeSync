import {
  AlertOctagon,
  Bot,
  Boxes,
  CheckCircle2,
  ClipboardList,
  Clock,
  Cpu,
  PackageCheck,
} from 'lucide-react';
import { OVERVIEW_ORDER_ACTIVITY } from '../../data/warehouseMockData';

export default function WarehouseOverview({
  orders,
  inventory,
  amrs,
  tasks,
  activities,
  onNavigateSection,
}) {
  const totalOrders = orders.length;
  const pendingOrders = orders.filter(
    (o) => o.status === 'Pending' || o.status === 'Order Placed'
  ).length;
  const inventoryProducts = inventory.length;
  const activeAmrs = amrs.filter(
    (a) => a.status === 'Picking' || a.status === 'Busy'
  ).length;
  const availableAmrs = amrs.filter((a) => a.status === 'Idle').length;
  const failedAmrs = amrs.filter((a) => a.status === 'Failed').length;
  const pickingTasks =
    tasks.filter((t) => t.status !== 'Assigned').length +
    orders.filter((o) => o.status === 'Picking').length;
  const completedTasks = orders.filter(
    (o) => o.status === 'Completed' || o.status === 'Dispatched'
  ).length;

  const kpis = [
    {
      label: 'Total Orders',
      value: totalOrders,
      meta: 'Live queue & completed',
      icon: ClipboardList,
      tone: 'blue',
      target: 'orders',
    },
    {
      label: 'Pending Orders',
      value: pendingOrders,
      meta: 'Awaiting pick dispatch',
      icon: Clock,
      tone: 'orange',
      target: 'orders',
    },
    {
      label: 'Inventory Products',
      value: inventoryProducts,
      meta: `${inventory.filter((i) => i.availableStock <= i.reorderPoint).length} low-stock alerts`,
      icon: Boxes,
      tone: 'cyan',
      target: 'inventory',
    },
    {
      label: 'Active AMRs',
      value: activeAmrs,
      meta: 'Busy or executing pick',
      icon: Cpu,
      tone: 'blue',
      target: 'fleet',
    },
    {
      label: 'Available AMRs',
      value: availableAmrs,
      meta: 'Ready for bid negotiation',
      icon: Bot,
      tone: 'green',
      target: 'fleet',
    },
    {
      label: 'Failed AMRs',
      value: failedAmrs,
      meta: failedAmrs > 0 ? 'Self-healing triggered' : 'All nodes nominal',
      icon: AlertOctagon,
      tone: failedAmrs > 0 ? 'red' : 'slate',
      target: 'recovery',
    },
    {
      label: 'Picking Tasks',
      value: pickingTasks,
      meta: 'Active & negotiable queue',
      icon: PackageCheck,
      tone: 'cyan',
      target: 'negotiation',
    },
    {
      label: 'Completed Tasks',
      value: completedTasks,
      meta: 'Fulfilled & dispatched',
      icon: CheckCircle2,
      tone: 'green',
      target: 'analytics',
    },
  ];

  const maxOrders = Math.max(...OVERVIEW_ORDER_ACTIVITY.map((d) => d.orders), 1);

  const totalUnits = inventory.reduce((s, i) => s + i.totalStock, 0);
  const reservedUnits = inventory.reduce((s, i) => s + i.reservedStock, 0);
  const availableUnits = inventory.reduce((s, i) => s + i.availableStock, 0);

  return (
    <>
      <div className="wh-section-banner">
        <p className="wh-section-sub">
          Real-time simulated command center for decentralized inventory, FEFO
          batch routing, and autonomous robot coordination.
        </p>
        <span className="wh-mock-pill">Mock Operational State • Ready for Socket.IO</span>
      </div>

      <div className="wh-kpi-grid">
        {kpis.map((kpi) => {
          const IconComponent = kpi.icon;
          return (
            <button
              key={kpi.label}
              type="button"
              className="wh-kpi-card"
              onClick={() => onNavigateSection(kpi.target)}
              style={{ textAlign: 'left', width: '100%' }}
            >
              <div>
                <div className="wh-kpi-label">{kpi.label}</div>
                <div className="wh-kpi-value">{kpi.value}</div>
                <div className="wh-kpi-meta">{kpi.meta}</div>
              </div>
              <div className={`wh-kpi-icon ${kpi.tone}`}>
                <IconComponent size={20} />
              </div>
            </button>
          );
        })}
      </div>

      <div className="wh-grid-asymmetric">
        <div className="wh-card">
          <div className="wh-card-header">
            <div>
              <h3 className="wh-card-title">Order Activity Chart (7-Day)</h3>
              <p className="wh-card-subtitle">
                Incoming customer orders vs. autonomous completions
              </p>
            </div>
            <div style={{ display: 'flex', gap: '12px', fontSize: '12px', fontWeight: 600 }}>
              <span style={{ color: '#2563eb' }}>● Total Orders</span>
              <span style={{ color: '#0891b2' }}>● Completed</span>
            </div>
          </div>

          <div className="wh-bar-chart" role="img" aria-label="Order activity bar chart">
            {OVERVIEW_ORDER_ACTIVITY.map((row) => (
              <div key={row.day} className="wh-bar-col">
                <span className="wh-bar-value">{row.orders}</span>
                <div className="wh-bar-track">
                  <div
                    className="wh-bar-fill blue"
                    style={{ height: `${Math.round((row.orders / maxOrders) * 100)}%` }}
                    title={`${row.day}: ${row.orders} orders`}
                  />
                  <div
                    className="wh-bar-fill cyan"
                    style={{ height: `${Math.round((row.completed / maxOrders) * 100)}%` }}
                    title={`${row.day}: ${row.completed} completed`}
                  />
                </div>
                <span className="wh-bar-label">{row.day}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="wh-card">
          <div className="wh-card-header">
            <div>
              <h3 className="wh-card-title">AMR Fleet Status</h3>
              <p className="wh-card-subtitle">
                Live battery &amp; workload distribution
              </p>
            </div>
            <button
              type="button"
              className="wh-btn wh-btn-outline wh-btn-sm"
              onClick={() => onNavigateSection('fleet')}
            >
              Open Floor Map
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {amrs.map((amr) => {
              const barColor =
                amr.status === 'Failed'
                  ? 'red'
                  : amr.battery >= 70
                    ? 'green'
                    : amr.battery >= 35
                      ? 'orange'
                      : 'red';
              return (
                <div key={amr.id} className="wh-progress-row">
                  <div className="wh-progress-head">
                    <span>
                      {amr.id} •{' '}
                      <span style={{ color: '#64748b', fontWeight: 500 }}>
                        {amr.status}
                      </span>
                    </span>
                    <span>
                      Battery {amr.battery}% · Load {amr.workload}%
                    </span>
                  </div>
                  <div className="wh-progress-track">
                    <div
                      className={`wh-progress-fill ${barColor}`}
                      style={{ width: `${amr.battery}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="wh-grid-3">
        <div className="wh-card">
          <div className="wh-card-header">
            <div>
              <h3 className="wh-card-title">Inventory Stock Overview</h3>
              <p className="wh-card-subtitle">{totalUnits} total units across 4 zones</p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="wh-progress-row">
              <div className="wh-progress-head">
                <span>Available Stock</span>
                <span>
                  {availableUnits} ({Math.round((availableUnits / Math.max(totalUnits, 1)) * 100)}%)
                </span>
              </div>
              <div className="wh-progress-track">
                <div
                  className="wh-progress-fill green"
                  style={{ width: `${Math.round((availableUnits / Math.max(totalUnits, 1)) * 100)}%` }}
                />
              </div>
            </div>

            <div className="wh-progress-row">
              <div className="wh-progress-head">
                <span>Reserved for Active Orders</span>
                <span>
                  {reservedUnits} ({Math.round((reservedUnits / Math.max(totalUnits, 1)) * 100)}%)
                </span>
              </div>
              <div className="wh-progress-track">
                <div
                  className="wh-progress-fill blue"
                  style={{ width: `${Math.round((reservedUnits / Math.max(totalUnits, 1)) * 100)}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="wh-card">
          <div className="wh-card-header">
            <div>
              <h3 className="wh-card-title">Task Completion Statistics</h3>
              <p className="wh-card-subtitle">Current shift execution breakdown</p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {[
              { label: 'Fulfilled & Dispatched', val: completedTasks, max: totalOrders, tone: 'green' },
              { label: 'Active Picking & Packing', val: orders.filter((o) => o.status === 'Picking' || o.status === 'Packing').length, max: totalOrders, tone: 'blue' },
              { label: 'Pending Assignment', val: pendingOrders, max: totalOrders, tone: 'orange' },
            ].map((stat) => (
              <div key={stat.label} className="wh-progress-row">
                <div className="wh-progress-head">
                  <span>{stat.label}</span>
                  <span>
                    {stat.val} / {stat.max}
                  </span>
                </div>
                <div className="wh-progress-track">
                  <div
                    className={`wh-progress-fill ${stat.tone}`}
                    style={{ width: `${Math.round((stat.val / Math.max(stat.max, 1)) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="wh-card">
          <div className="wh-card-header">
            <div>
              <h3 className="wh-card-title">Recent Warehouse Activity</h3>
              <p className="wh-card-subtitle">Latest agent &amp; FEFO events</p>
            </div>
          </div>

          <div className="wh-timeline">
            {activities.slice(0, 4).map((act) => (
              <div key={act.id} className="wh-timeline-item">
                <span className={`wh-timeline-dot ${act.tone}`} />
                <div>
                  <div className="wh-timeline-time">{act.time}</div>
                  <div className="wh-timeline-title">{act.title}</div>
                  <div className="wh-timeline-detail">{act.detail}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
