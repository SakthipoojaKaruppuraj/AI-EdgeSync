import { useCallback, useState } from 'react';
import {
  INITIAL_ACTIVITY_TIMELINE,
  INITIAL_AMR_FLEET,
  INITIAL_FAILURE_INCIDENTS,
  INITIAL_FEFO_BATCHES,
  INITIAL_INVENTORY_ITEMS,
  INITIAL_NEGOTIATION_TASKS,
  INITIAL_NOTIFICATIONS,
  INITIAL_WAREHOUSE_ORDERS,
} from '../../data/warehouseMockData';
import '../../styles/warehouse.css';
import WarehouseSidebar from './WarehouseSidebar';
import WarehouseTopbar from './WarehouseTopbar';
import WarehouseOverview from './WarehouseOverview';
import LiveOrdersView from './LiveOrdersView';
import InventoryManagementView from './InventoryManagementView';
import FefoBatchView from './FefoBatchView';
import AmrFleetView from './AmrFleetView';
import TaskNegotiationView from './TaskNegotiationView';
import FailureRecoveryView from './FailureRecoveryView';
import AnalyticsView from './AnalyticsView';
import SystemSettingsView from './SystemSettingsView';

const SECTION_TITLES = {
  overview: 'Overview',
  orders: 'Live Orders',
  inventory: 'Inventory Management',
  fefo: 'FEFO Batch Management',
  fleet: 'AMR Fleet Management',
  negotiation: 'Task Negotiation',
  recovery: 'Failure Recovery',
  analytics: 'Analytics',
  settings: 'System Settings',
};

export default function WarehouseDashboard({ onSwitchToStorefront }) {
  const [activeSection, setActiveSection] = useState('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');

  // Centralized interactive frontend mock state
  const [orders, setOrders] = useState(INITIAL_WAREHOUSE_ORDERS);
  const [inventory, setInventory] = useState(INITIAL_INVENTORY_ITEMS);
  const [batches, setBatches] = useState(INITIAL_FEFO_BATCHES);
  const [amrs, setAmrs] = useState(INITIAL_AMR_FLEET);
  const [tasks, setTasks] = useState(INITIAL_NEGOTIATION_TASKS);
  const [incidents, setIncidents] = useState(INITIAL_FAILURE_INCIDENTS);
  const [activities, setActivities] = useState(INITIAL_ACTIVITY_TIMELINE);
  const [notifications, setNotifications] = useState(INITIAL_NOTIFICATIONS);
  const [settings, setSettings] = useState({
    expiryWarningDays: 30,
    autoRecoveryEnabled: true,
    telemetryIntervalSec: 2,
  });

  const pushActivityAndAlert = useCallback((title, detail, tone = 'blue', level = 'info') => {
    const time = new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    setActivities((prev) => [
      { id: `ACT-${Date.now()}`, time, title, detail, tone },
      ...prev,
    ]);
    setNotifications((prev) => [
      {
        id: `NOTIF-${Date.now()}`,
        title,
        message: detail,
        level,
        time: 'Just now',
        unread: true,
      },
      ...prev,
    ]);
  }, []);

  const handleUpdateOrder = useCallback((orderId, patch) => {
    setOrders((prev) =>
      prev.map((o) => (o.orderId === orderId ? { ...o, ...patch } : o))
    );
  }, []);

  const handleRestockProduct = useCallback(
    (productId, amount) => {
      setInventory((prev) =>
        prev.map((item) =>
          item.id === productId
            ? {
                ...item,
                totalStock: item.totalStock + amount,
                availableStock: item.availableStock + amount,
              }
            : item
        )
      );
      pushActivityAndAlert(
        `Replenished ${productId}`,
        `Added +${amount} units to warehouse bin stock.`,
        'green',
        'info'
      );
    },
    [pushActivityAndAlert]
  );

  const handleUpdateAmrState = useCallback((amrId, patch) => {
    setAmrs((prev) =>
      prev.map((a) => (a.id === amrId ? { ...a, ...patch } : a))
    );
  }, []);

  const handleAssignTaskToAmr = useCallback(
    (taskId, winnerAmrId, taskObj) => {
      setTasks((prev) =>
        prev.map((t) =>
          t.taskId === taskId
            ? { ...t, status: 'Assigned', assignedAmr: winnerAmrId }
            : t
        )
      );
      setAmrs((prev) =>
        prev.map((a) =>
          a.id === winnerAmrId
            ? {
                ...a,
                status: 'Picking',
                assignedTask: `${taskId} (${taskObj.orderId})`,
                targetZone: taskObj.pickupZone,
                destination: taskObj.destinationPos,
                workload: Math.min(95, a.workload + 22),
              }
            : a
        )
      );
      setOrders((prev) =>
        prev.map((o) =>
          o.orderId === taskObj.orderId
            ? { ...o, status: 'Picking', assignedAmr: winnerAmrId }
            : o
        )
      );
      pushActivityAndAlert(
        `${winnerAmrId} Won Negotiation for ${taskId}`,
        `Assigned ${taskObj.orderId} (${taskObj.pickupZone}) via multi-agent bidding.`,
        'cyan',
        'info'
      );
    },
    [pushActivityAndAlert]
  );

  const handleSimulateFailure = useCallback(
    (phase) => {
      if (phase === 'fail') {
        setAmrs((prev) =>
          prev.map((a) =>
            a.id === 'AMR-02'
              ? {
                  ...a,
                  status: 'Failed',
                  assignedTask: 'FAULT: Drive Motor Overcurrent',
                }
              : a
          )
        );
        setIncidents((prev) => [
          {
            incidentId: `INC-${Math.floor(210 + Math.random() * 80)}`,
            failedAmr: 'AMR-02',
            failureType: 'Drive Motor Overcurrent (Simulated)',
            detectionTime: new Date().toLocaleTimeString('en-IN', {
              hour12: false,
            }),
            affectedTask: 'TSK-409 (ORD-9043)',
            recoveryStatus: 'Recovering',
            reassignedRobot: '',
            recoveryDurationSec: null,
          },
          ...prev,
        ]);
        pushActivityAndAlert(
          'AMR-02 Failure Detected',
          'Watchdog flagged AMR-02 offline; releasing TSK-409 for re-negotiation.',
          'red',
          'critical'
        );
      } else if (phase === 'recover') {
        setAmrs((prev) =>
          prev.map((a) =>
            a.id === 'AMR-03'
              ? {
                  ...a,
                  status: 'Picking',
                  assignedTask: 'TSK-409 (ORD-9043) [Reassigned]',
                  targetZone: 'Zone C • Cold Rack C-02',
                  destination: { x: 26, y: 68 },
                  workload: 46,
                }
              : a
          )
        );
        setOrders((prev) =>
          prev.map((o) =>
            o.orderId === 'ORD-9043' ? { ...o, assignedAmr: 'AMR-03' } : o
          )
        );
        setIncidents((prev) =>
          prev.map((inc, index) =>
            index === 0 && inc.recoveryStatus === 'Recovering'
              ? {
                  ...inc,
                  recoveryStatus: 'Recovered',
                  reassignedRobot: 'AMR-03',
                  recoveryDurationSec: 2.7,
                }
              : inc
          )
        );
        pushActivityAndAlert(
          'Self-Healing Complete: AMR-03 Reassigned',
          'TSK-409 (ORD-9043) automatically transferred from AMR-02 to AMR-03.',
          'green',
          'info'
        );
      }
    },
    [pushActivityAndAlert]
  );

  const handleResetFailureSimulation = useCallback(() => {
    setAmrs(INITIAL_AMR_FLEET);
    setOrders(INITIAL_WAREHOUSE_ORDERS);
    setIncidents(INITIAL_FAILURE_INCIDENTS);
  }, []);

  const handleResetAllMockData = useCallback(() => {
    setOrders(INITIAL_WAREHOUSE_ORDERS);
    setInventory(INITIAL_INVENTORY_ITEMS);
    setBatches(INITIAL_FEFO_BATCHES);
    setAmrs(INITIAL_AMR_FLEET);
    setTasks(INITIAL_NEGOTIATION_TASKS);
    setIncidents(INITIAL_FAILURE_INCIDENTS);
    setActivities(INITIAL_ACTIVITY_TIMELINE);
    setNotifications(INITIAL_NOTIFICATIONS);
  }, []);

  const activePageTitle = SECTION_TITLES[activeSection] || 'Overview';

  const pendingOrdersCount = orders.filter(
    (o) => o.status === 'Pending' || o.status === 'Order Placed'
  ).length;
  const failedAmrCount = amrs.filter((a) => a.status === 'Failed').length;

  return (
    <div className="wh-shell">
      {mobileSidebarOpen && (
        <div
          className="wh-drawer-backdrop"
          style={{ zIndex: 44 }}
          onClick={() => setMobileSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <WarehouseSidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        pendingOrdersCount={pendingOrdersCount}
        failedAmrCount={failedAmrCount}
        onSwitchToStorefront={onSwitchToStorefront}
      />

      <div className="wh-workspace">
        <WarehouseTopbar
          pageTitle={activePageTitle}
          globalSearch={globalSearch}
          onGlobalSearchChange={setGlobalSearch}
          notifications={notifications}
          onMarkAllRead={() =>
            setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })))
          }
          onToggleMobileMenu={() => setMobileSidebarOpen((o) => !o)}
          onSwitchToStorefront={onSwitchToStorefront}
        />

        <main className="wh-main">
          {activeSection === 'overview' && (
            <WarehouseOverview
              orders={orders}
              inventory={inventory}
              amrs={amrs}
              tasks={tasks}
              activities={activities}
              onNavigateSection={setActiveSection}
            />
          )}

          {activeSection === 'orders' && (
            <LiveOrdersView
              orders={orders}
              amrs={amrs}
              globalSearch={globalSearch}
              onUpdateOrder={handleUpdateOrder}
            />
          )}

          {activeSection === 'inventory' && (
            <InventoryManagementView
              inventory={inventory}
              globalSearch={globalSearch}
              onRestockProduct={handleRestockProduct}
            />
          )}

          {activeSection === 'fefo' && (
            <FefoBatchView
              batches={batches}
              expiryWarningDays={settings.expiryWarningDays}
              globalSearch={globalSearch}
            />
          )}

          {activeSection === 'fleet' && (
            <AmrFleetView
              amrs={amrs}
              onUpdateAmrState={handleUpdateAmrState}
            />
          )}

          {activeSection === 'negotiation' && (
            <TaskNegotiationView
              tasks={tasks}
              amrs={amrs}
              onAssignTaskToAmr={handleAssignTaskToAmr}
            />
          )}

          {activeSection === 'recovery' && (
            <FailureRecoveryView
              incidents={incidents}
              amrs={amrs}
              onSimulateFailure={handleSimulateFailure}
              onResetSimulation={handleResetFailureSimulation}
            />
          )}

          {activeSection === 'analytics' && <AnalyticsView />}

          {activeSection === 'settings' && (
            <SystemSettingsView
              settings={settings}
              onSaveSettings={setSettings}
              onResetAllMockData={handleResetAllMockData}
            />
          )}
        </main>
      </div>
    </div>
  );
}
