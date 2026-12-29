
import { useCallback, useEffect, useRef, useState } from 'react';

import {
  INITIAL_ACTIVITY_TIMELINE,
  INITIAL_FAILURE_INCIDENTS,
  INITIAL_NOTIFICATIONS,
} from '../../data/warehouseMockData';

import {
  fetchWarehouseOrders,
  fetchInventory,
  fetchInventoryBatches,
  fetchPickingTasks,
  fetchAmrs,
  negotiateAmrTask,
  simulateAmrMovement,
  simulateAmrFailure,
  updateOrderStatus,
} from '../../services/api';

import { useWarehouseSocket } from '../../services/warehouseSocket';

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

// Convert database orders into the format expected by the dashboard.
function mapOrder(order, mappedTasks = []) {
  const linkedTask = mappedTasks.find(
    (task) =>
      task.orderDatabaseId === order.id ||
      (order.order_number && task.orderId === order.order_number)
  );

  return {
    orderId: order.order_number || `ORD-${order.id}`,
    databaseId: order.id,
    customerName: order.customer_name || 'Customer',
    customerEmail: order.customer_email || '',
    customerPhone: order.customer_phone || '',
    deliveryAddress: order.delivery_address || order.address || '',
    product: order.product_title || linkedTask?.product || 'Order Items',
    productId: order.product_id || '',
    quantity: Number(order.total_quantity || order.quantity || 0),
    orderDate: order.created_at || order.order_date || new Date().toISOString(),
    status: order.status || 'Order Placed',
    packingStartedAt: order.packing_started_at || null,
    dispatchedAt: order.dispatched_at || null,
    assignedAmr: linkedTask?.assignedAmr || order.assigned_robot || '',
    pickingTaskId: linkedTask?.databaseId || null,
    pickingTaskNumber: order.task_number || linkedTask?.taskNumber || '',
    pickingTaskStatus: order.picking_task_status || linkedTask?.status || '',
    priority: 'Normal',
    zone: 'Warehouse',
    batchCode: '',
    totalValue: Number(
      order.total ?? order.total_amount ?? order.total_price ?? 0
    ),
  };
}

function mapInventory(item) {
  const totalStock = Number(item.stock_quantity || 0);
  const reservedStock = Number(item.reserved_quantity || 0);

  return {
    id: item.id,
    name: item.title || `Product ${item.id}`,
    category: item.category || 'General',
    totalStock,
    reservedStock,
    availableStock: Number(
      item.available_stock ?? totalStock - reservedStock
    ),
    reorderPoint: 10,
    zone: 'Warehouse',
    unitPrice: Number(item.price || 0),
    accent: 'blue',
    icon: 'package',
  };
}

function mapBatch(batch) {
  return {
    batchId: batch.id,
    batchCode: batch.batch_code,
    productId: batch.product_id,
    product: batch.product_title || `Product ${batch.product_id}`,
    quantity: Number(batch.quantity || 0),
    reservedQuantity: Number(batch.reserved_quantity || 0),
    availableQuantity: Number(batch.available_stock || 0),
    manufacturingDate: '—',
    expiryDate: batch.expiry_date,
    rack: 'Warehouse',
    status: batch.batch_status,
  };
}

function mapTask(task) {
  const numericId = Number(task.id || 0);
  return {
    taskId: String(task.id),
    databaseId: task.id,
    taskNumber: task.task_number || `PICK-${task.id}`,
    orderId: task.order_number || `ORD-${task.order_id}`,
    orderDatabaseId: task.order_id,
    orderStatus: task.order_status || '',
    product: task.product_title || 'Picking Task',
    pickupZone: 'Warehouse',
    destinationPos: {
      x: (numericId % 10) + 1,
      y: (numericId % 8) + 1,
    },
    priority: 'Normal',
    estimatedPayloadKg: 0,
    createdAt: task.created_at,
    status: task.status,
    assignedAmr: task.assigned_robot || '',
  };
}

function mapAmr(robot, mappedTasks = []) {
  const activeTask = mappedTasks.find(
    (task) =>
      task.assignedAmr === robot.robot_code &&
      ['Assigned', 'In Progress'].includes(task.status)
  );

  return {
    id: robot.robot_code,
    name: robot.robot_code,
    battery: Number(robot.battery_level || 0),
    status: robot.status,
    position: {
      x: Number(robot.position_x || 0),
      y: Number(robot.position_y || 0),
    },
    destination: activeTask
      ? activeTask.destinationPos
      : {
          x: Number(robot.position_x || 0),
          y: Number(robot.position_y || 0),
        },
    assignedTask: activeTask ? activeTask.taskNumber : '',
    assignedTaskId: activeTask ? activeTask.databaseId : null,
    assignedTaskStatus: activeTask ? activeTask.status : '',
    assignedOrderId: activeTask ? activeTask.orderId : '',
    assignedOrderDatabaseId: activeTask ? activeTask.orderDatabaseId : null,
    targetZone: activeTask ? activeTask.pickupZone : 'Staging Bay',
    workload: Number(robot.workload || 0),
    reliability: Number(robot.reliability || 0),
    distanceTravelled: 0,
    speedMps: 0,
    firmware: '—',
  };
}

export default function WarehouseDashboard({ onSwitchToStorefront }) {
  const [activeSection, setActiveSection] = useState('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');

  // Keep mock activity and notification history separate from live DB data.
  const [orders, setOrders] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [batches, setBatches] = useState([]);
  const [amrs, setAmrs] = useState([]);
  const [tasks, setTasks] = useState([]);

  const [incidents, setIncidents] = useState(INITIAL_FAILURE_INCIDENTS);
  const [activities, setActivities] = useState(INITIAL_ACTIVITY_TIMELINE);
  const [notifications, setNotifications] = useState(INITIAL_NOTIFICATIONS);

  const [dataSource, setDataSource] = useState('connecting');
  const [refreshError, setRefreshError] = useState('');

  const latestTasksRef = useRef([]);
  const isRefreshingRef = useRef(false);
  const queuedRefreshRef = useRef(false);

  const [settings, setSettings] = useState({
    expiryWarningDays: 30,
    autoRecoveryEnabled: true,
    telemetryIntervalSec: 2,
  });

  const pushActivityAndAlert = useCallback(
    (title, detail, tone = 'blue', level = 'info') => {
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
    },
    []
  );

  // Fetch actual warehouse records from the backend (coalesces concurrent refreshes).
  const refreshWarehouseData = useCallback(async () => {
    if (isRefreshingRef.current) {
      queuedRefreshRef.current = true;
      return;
    }

    isRefreshingRef.current = true;

    try {
      do {
        queuedRefreshRef.current = false;

        const results = await Promise.allSettled([
          fetchWarehouseOrders(),
          fetchInventory(),
          fetchInventoryBatches(),
          fetchPickingTasks(),
          fetchAmrs(),
        ]);

        const [
          orderResult,
          inventoryResult,
          batchResult,
          taskResult,
          amrResult,
        ] = results;

        const failedRequests = results.filter(
          (result) => result.status === 'rejected'
        );

        let currentTasks = latestTasksRef.current;

        if (taskResult.status === 'fulfilled') {
          currentTasks = taskResult.value.map(mapTask);
          latestTasksRef.current = currentTasks;
          setTasks(currentTasks);
        }

        if (orderResult.status === 'fulfilled') {
          setOrders(
            orderResult.value.map((order) => mapOrder(order, currentTasks))
          );
        }

        if (inventoryResult.status === 'fulfilled') {
          setInventory(inventoryResult.value.map(mapInventory));
        }

        if (batchResult.status === 'fulfilled') {
          setBatches(batchResult.value.map(mapBatch));
        }

        if (amrResult.status === 'fulfilled') {
          setAmrs(
            amrResult.value.map((robot) => mapAmr(robot, currentTasks))
          );
        }

        if (failedRequests.length === 0) {
          setDataSource('live');
          setRefreshError('');
        } else {
          setDataSource('partial');
          setRefreshError(
            `${failedRequests.length} warehouse API request(s) failed.`
          );
        }
      } while (queuedRefreshRef.current);
    } catch (error) {
      setDataSource('disconnected');
      setRefreshError(error.message || 'Unable to load warehouse data.');
    } finally {
      isRefreshingRef.current = false;
    }
  }, []);

  // Initial load.
  useEffect(() => {
    refreshWarehouseData();
  }, [refreshWarehouseData]);

  // Socket.IO events trigger a fresh read from the backend.
  const handleOrderUpdated = useCallback(
    (updatedOrder) => {
      refreshWarehouseData();
      const orderNum = updatedOrder?.order_number || updatedOrder?.orderId;
      const nextStatus = updatedOrder?.status;
      pushActivityAndAlert(
        orderNum && nextStatus
          ? `Order ${orderNum} → ${nextStatus}`
          : 'Order Updated',
        orderNum && nextStatus
          ? `Live Socket.IO update: order status changed to ${nextStatus}.`
          : 'A backend order update was received.',
        nextStatus === 'Dispatched'
          ? 'green'
          : nextStatus === 'Packing'
            ? 'cyan'
            : 'blue'
      );
    },
    [refreshWarehouseData, pushActivityAndAlert]
  );

  const handleAmrAssigned = useCallback(() => {
    refreshWarehouseData();
    pushActivityAndAlert(
      'AMR Assignment Updated',
      'The backend reported an AMR assignment.',
      'cyan'
    );
  }, [refreshWarehouseData, pushActivityAndAlert]);

  const handlePickingTaskUpdated = useCallback(() => {
    refreshWarehouseData();
  }, [refreshWarehouseData]);

  const handleAmrMovement = useCallback(
    (movement) => {
      refreshWarehouseData();
      if (movement?.robotCode) {
        pushActivityAndAlert(
          `${movement.robotCode} Movement Synced`,
          `Moved to (${movement.to?.x ?? '—'}, ${movement.to?.y ?? '—'}), Battery ${movement.remainingBattery ?? '—'}%, Status: ${movement.status || 'Picking'}.`,
          'cyan'
        );
      }
    },
    [refreshWarehouseData, pushActivityAndAlert]
  );

  const handleAmrNegotiation = useCallback(() => {
    refreshWarehouseData();
    pushActivityAndAlert(
      'AMR Negotiation Completed',
      'Multi-AMR negotiation results were received from the backend.',
      'green'
    );
  }, [refreshWarehouseData, pushActivityAndAlert]);

  const { connectionState } = useWarehouseSocket({
    onOrderUpdated: handleOrderUpdated,
    onAmrAssigned: handleAmrAssigned,
    onPickingTaskUpdated: handlePickingTaskUpdated,
    onAmrMovement: handleAmrMovement,
    onAmrNegotiation: handleAmrNegotiation,
  });

  // Restocking is disabled because no stock-receiving endpoint exists yet.
  const handleRestockProduct = useCallback(() => {
    pushActivityAndAlert(
      'Restocking Unavailable',
      'A backend stock-receiving endpoint is required to update inventory.',
      'orange',
      'warning'
    );
  }, [pushActivityAndAlert]);

  // Stage 1: Simulate AMR movement to picking location via backend API.
  const handleSimulateMovement = useCallback(
    async (robotCode) => {
      try {
        const result = await simulateAmrMovement(robotCode);
        await refreshWarehouseData();

        const movement = result?.movement;
        pushActivityAndAlert(
          `${robotCode} Arrived at Picking Location`,
          movement
            ? `Coordinates (${movement.to?.x}, ${movement.to?.y}), Battery ${movement.remainingBattery}%, Task ${movement.taskNumber} In Progress.`
            : `${robotCode} moved to picking station.`,
          'cyan'
        );

        return result;
      } catch (error) {
        pushActivityAndAlert(
          `${robotCode} Movement Failed`,
          error.message,
          'red',
          'critical'
        );
        throw error;
      }
    },
    [refreshWarehouseData, pushActivityAndAlert]
  );

  // Stage 1: Complete picking and deduct batch + product inventory via backend API.
  const handleCompletePicking = useCallback(
    async (orderIdentifier) => {
      try {
        const result = await updateOrderStatus(
          orderIdentifier,
          'Picking Completed'
        );
        await refreshWarehouseData();

        const updatedNumber =
          result?.order?.order_number || String(orderIdentifier);

        pushActivityAndAlert(
          `Picking Completed — ${updatedNumber}`,
          'Batch & product stock deducted and assigned AMR released to Idle.',
          'green'
        );

        return result;
      } catch (error) {
        pushActivityAndAlert(
          `Picking Completion Failed (${orderIdentifier})`,
          error.message,
          'red',
          'critical'
        );
        throw error;
      }
    },
    [refreshWarehouseData, pushActivityAndAlert]
  );

  // Stage 2: Start Packing (Picking Completed -> Packing)
  const handleStartPacking = useCallback(
    async (orderIdentifier) => {
      try {
        const result = await updateOrderStatus(orderIdentifier, 'Packing');
        await refreshWarehouseData();

        const updatedNumber =
          result?.order?.order_number || String(orderIdentifier);

        pushActivityAndAlert(
          `Packing Started — ${updatedNumber}`,
          'Order entered the Packing stage.',
          'cyan'
        );

        return result;
      } catch (error) {
        pushActivityAndAlert(
          `Start Packing Failed (${orderIdentifier})`,
          error.message,
          'red',
          'critical'
        );
        throw error;
      }
    },
    [refreshWarehouseData, pushActivityAndAlert]
  );

  // Stage 2: Complete Packing / Dispatch (Packing -> Dispatched)
  const handleDispatchOrder = useCallback(
    async (orderIdentifier) => {
      try {
        const result = await updateOrderStatus(orderIdentifier, 'Dispatched');
        await refreshWarehouseData();

        const updatedNumber =
          result?.order?.order_number || String(orderIdentifier);

        pushActivityAndAlert(
          `Order Dispatched — ${updatedNumber}`,
          'Packing completed and order dispatched from warehouse.',
          'green'
        );

        return result;
      } catch (error) {
        pushActivityAndAlert(
          `Dispatch Failed (${orderIdentifier})`,
          error.message,
          'red',
          'critical'
        );
        throw error;
      }
    },
    [refreshWarehouseData, pushActivityAndAlert]
  );

  // Real backend task negotiation.
  const handleAssignTaskToAmr = useCallback(
    async (taskId) => {
      try {
        const result = await negotiateAmrTask(taskId);

        await refreshWarehouseData();

        const winner =
          result?.negotiation?.winner?.robot_code ||
          result?.negotiation?.winner?.robotCode ||
          result?.negotiation?.winner;

        pushActivityAndAlert(
          'Task Negotiation Completed',
          `Backend negotiation completed for task ${taskId}. ${
            winner ? `Winner: ${winner}.` : ''
          }`,
          'green'
        );

        return result;
      } catch (error) {
        pushActivityAndAlert(
          'Negotiation Failed',
          error.message,
          'red',
          'critical'
        );
        throw error;
      }
    },
    [refreshWarehouseData, pushActivityAndAlert]
  );

  // Trigger an actual backend failure simulation for an AMR with an active task.
  const handleSimulateFailure = useCallback(
    async (phase, robotCode = 'AMR-02', taskId = null) => {
      if (phase !== 'fail') {
        await refreshWarehouseData();
        return;
      }

      const affectedTask =
        tasks.find(
          (task) =>
            task.assignedAmr === robotCode &&
            ['Assigned', 'In Progress'].includes(task.status)
        ) ||
        tasks.find(
          (task) =>
            task.assigned_robot === robotCode &&
            ['Assigned', 'In Progress'].includes(task.status)
        );

      const selectedTaskId = taskId || affectedTask?.databaseId;

      if (!selectedTaskId) {
        throw new Error(
          `No active task found for ${robotCode}. Assign a task before simulating failure.`
        );
      }

      try {
        const result = await simulateAmrFailure(
          robotCode,
          selectedTaskId
        );

        await refreshWarehouseData();

        const recovery = result?.recovery;
        const reassignedRobot =
          recovery?.negotiation?.winner?.robot_code ||
          recovery?.negotiation?.winner?.robotCode ||
          '';

        setIncidents((prev) => [
          {
            incidentId: `INC-${Date.now()}`,
            failedAmr: robotCode,
            failureType: 'Simulated AMR Failure',
            detectionTime: new Date().toLocaleTimeString('en-IN'),
            affectedTask: String(selectedTaskId),
            recoveryStatus: 'Recovered',
            reassignedRobot,
            recoveryDurationSec: null,
          },
          ...prev,
        ]);

        pushActivityAndAlert(
          `${robotCode} Failure Simulated`,
          `Backend failure and task recovery operation completed for task ${selectedTaskId}.`,
          'red',
          'critical'
        );

        return result;
      } catch (error) {
        pushActivityAndAlert(
          'Failure Recovery Failed',
          error.message,
          'red',
          'critical'
        );
        throw error;
      }
    },
    [tasks, refreshWarehouseData, pushActivityAndAlert]
  );

  const handleResetFailureSimulation = useCallback(() => {
    refreshWarehouseData();
  }, [refreshWarehouseData]);

  const handleResetAllMockData = useCallback(() => {
    setIncidents(INITIAL_FAILURE_INCIDENTS);
    setActivities(INITIAL_ACTIVITY_TIMELINE);
    setNotifications(INITIAL_NOTIFICATIONS);
    refreshWarehouseData();
  }, [refreshWarehouseData]);

  const activePageTitle = SECTION_TITLES[activeSection] || 'Overview';

  const pendingOrdersCount = orders.filter(
    (order) =>
      order.status === 'Pending' || order.status === 'Order Placed'
  ).length;

  const failedAmrCount = amrs.filter(
    (amr) => amr.status === 'Failed'
  ).length;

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
        onToggleCollapse={() => setSidebarCollapsed((value) => !value)}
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
            setNotifications((prev) =>
              prev.map((notification) => ({
                ...notification,
                unread: false,
              }))
            )
          }
          onToggleMobileMenu={() =>
            setMobileSidebarOpen((value) => !value)
          }
          onSwitchToStorefront={onSwitchToStorefront}
        />

        <main className="wh-main">
          <div
            style={{
              padding: '8px 14px',
              marginBottom: 12,
              borderRadius: 8,
              background:
                dataSource === 'live'
                  ? '#ecfdf5'
                  : dataSource === 'partial'
                    ? '#fff7ed'
                    : '#fef2f2',
              color:
                dataSource === 'live'
                  ? '#047857'
                  : dataSource === 'partial'
                    ? '#c2410c'
                    : '#b91c1c',
              fontSize: 13,
            }}
          >
            <strong>Backend data:</strong>{' '}
            {dataSource === 'live'
              ? 'Connected — warehouse data loaded'
              : dataSource === 'partial'
                ? 'Partially loaded — some API requests failed'
                : dataSource === 'connecting'
                  ? 'Loading warehouse data...'
                  : 'Disconnected — unable to load live warehouse data'}
            {' · '}
            <strong>Socket.IO:</strong> {connectionState}
            {refreshError && ` · ${refreshError}`}
          </div>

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
              globalSearch={globalSearch}
              onCompletePicking={handleCompletePicking}
              onStartPacking={handleStartPacking}
              onDispatchOrder={handleDispatchOrder}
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
              onSimulateMovement={handleSimulateMovement}
              onCompletePicking={handleCompletePicking}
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
              tasks={tasks}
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
