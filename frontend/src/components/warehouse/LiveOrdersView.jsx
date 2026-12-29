import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpDown,
  Bot,
  Box,
  CheckCircle2,
  Clock,
  Eye,
  Loader2,
  MapPin,
  Phone,
  Search,
  Truck,
  User,
  X,
} from 'lucide-react';

const ORDER_STATUSES = [
  'All',
  'Order Placed',
  'Pending',
  'Picking',
  'Picking Completed',
  'Packing',
  'Dispatched',
  'Completed',
  'Cancelled',
];

function getOrderBadgeTone(status) {
  switch (status) {
    case 'Order Placed':
      return 'slate';
    case 'Pending':
      return 'orange';
    case 'Picking':
      return 'blue';
    case 'Picking Completed':
      return 'green';
    case 'Packing':
      return 'cyan';
    case 'Dispatched':
      return 'purple';
    case 'Completed':
      return 'green';
    case 'Cancelled':
      return 'red';
    default:
      return 'slate';
  }
}

function getTaskBadgeTone(status) {
  switch (status) {
    case 'In Progress':
      return 'cyan';
    case 'Assigned':
      return 'blue';
    case 'Completed':
      return 'green';
    case 'Pending':
      return 'orange';
    case 'Cancelled':
      return 'red';
    default:
      return 'slate';
  }
}

function formatTimestamp(ts) {
  if (!ts) return '—';
  return new Date(ts).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export default function LiveOrdersView({
  orders = [],
  globalSearch = '',
  onCompletePicking,
  onStartPacking,
  onDispatchOrder,
}) {
  const [localSearch, setLocalSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortField, setSortField] = useState('orderDate');
  const [sortDir, setSortDir] = useState('desc');
  const [selectedOrderId, setSelectedOrderId] = useState(null);
  const [pendingOrders, setPendingOrders] = useState({});
  const [feedback, setFeedback] = useState(null);

  const effectiveQuery = (localSearch || globalSearch).trim().toLowerCase();

  const filteredOrders = useMemo(() => {
    const list = orders.filter((order) => {
      if (statusFilter !== 'All' && order.status !== statusFilter) {
        return false;
      }
      if (!effectiveQuery) return true;
      return (
        order.orderId.toLowerCase().includes(effectiveQuery) ||
        order.customerName.toLowerCase().includes(effectiveQuery) ||
        order.product.toLowerCase().includes(effectiveQuery) ||
        (order.assignedAmr || '').toLowerCase().includes(effectiveQuery) ||
        (order.pickingTaskNumber || '').toLowerCase().includes(effectiveQuery)
      );
    });

    return [...list].sort((a, b) => {
      let cmp;
      if (sortField === 'quantity') {
        cmp = a.quantity - b.quantity;
      } else if (sortField === 'orderDate') {
        cmp = new Date(a.orderDate) - new Date(b.orderDate);
      } else {
        cmp = String(a[sortField] || '').localeCompare(
          String(b[sortField] || '')
        );
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [orders, statusFilter, effectiveQuery, sortField, sortDir]);

  const selectedOrder =
    orders.find((o) => o.orderId === selectedOrderId) || null;

  const toggleSort = (field) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  };

  const canCompletePicking = (order) =>
    order.status === 'Order Placed' &&
    order.pickingTaskStatus === 'In Progress';

  const canStartPacking = (order) =>
    order.status === 'Picking Completed';

  const canDispatchOrder = (order) =>
    order.status === 'Packing';

  const runOrderTransition = async (order, actionType, handler, successMsgBuilder) => {
    const orderIdentifier = order.databaseId ?? order.orderId;
    if (!handler || pendingOrders[orderIdentifier]) {
      return;
    }

    setPendingOrders((prev) => ({ ...prev, [orderIdentifier]: actionType }));
    setFeedback(null);

    try {
      const result = await handler(orderIdentifier);
      const updatedOrderNumber =
        result?.order?.order_number || order.orderId;

      setFeedback({
        type: 'success',
        message: successMsgBuilder(updatedOrderNumber, result),
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err.message || `Unable to update status for ${order.orderId}.`,
      });
    } finally {
      setPendingOrders((prev) => {
        const next = { ...prev };
        delete next[orderIdentifier];
        return next;
      });
    }
  };

  const handleCompleteOrderPicking = (order) => {
    if (!canCompletePicking(order)) return;
    runOrderTransition(
      order,
      'complete_picking',
      onCompletePicking,
      (num) =>
        `Picking completed for ${num}. Inventory deducted, picking task marked Completed, and assigned AMR released to Idle.`
    );
  };

  const handleStartOrderPacking = (order) => {
    if (!canStartPacking(order)) return;
    runOrderTransition(
      order,
      'start_packing',
      onStartPacking,
      (num) => `Packing started for ${num}. Order status updated to Packing.`
    );
  };

  const handleCompletePackingDispatch = (order) => {
    if (!canDispatchOrder(order)) return;
    runOrderTransition(
      order,
      'dispatch',
      onDispatchOrder,
      (num) =>
        `Packing completed and ${num} has been Dispatched (inventory unchanged).`
    );
  };

  return (
    <>
      {feedback && (
        <div
          role="status"
          style={{
            padding: '12px 16px',
            borderRadius: 12,
            background:
              feedback.type === 'success' ? '#ecfdf5' : '#fef2f2',
            border: `1px solid ${
              feedback.type === 'success' ? '#a7f3d0' : '#fecaca'
            }`,
            color: feedback.type === 'success' ? '#047857' : '#b91c1c',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            fontSize: 13.5,
            fontWeight: 600,
          }}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
          ) : (
            <AlertCircle size={18} style={{ flexShrink: 0 }} />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      <div className="wh-card">
        <div className="wh-toolbar">
          <div className="wh-toolbar-filters">
            <div style={{ position: 'relative' }}>
              <Search
                size={15}
                style={{
                  position: 'absolute',
                  left: 11,
                  top: 11,
                  color: '#64748b',
                }}
              />
              <input
                type="search"
                className="wh-input"
                style={{ paddingLeft: 34, minWidth: 250 }}
                placeholder="Search Order ID, customer, task, AMR..."
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                aria-label="Search live orders"
              />
            </div>

            <select
              className="wh-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by order status"
            >
              {ORDER_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s === 'All' ? 'All Statuses' : s}
                </option>
              ))}
            </select>
          </div>

          <div style={{ fontSize: 13, fontWeight: 600, color: '#64748b' }}>
            Showing {filteredOrders.length} of {orders.length} orders
          </div>
        </div>

        <div className="wh-table-wrap">
          <table className="wh-table">
            <thead>
              <tr>
                <th>
                  <button
                    type="button"
                    className="wh-sort-btn"
                    onClick={() => toggleSort('orderId')}
                  >
                    <span>Order ID</span>
                    <ArrowUpDown size={13} />
                  </button>
                </th>
                <th>
                  <button
                    type="button"
                    className="wh-sort-btn"
                    onClick={() => toggleSort('customerName')}
                  >
                    <span>Customer Name</span>
                    <ArrowUpDown size={13} />
                  </button>
                </th>
                <th>Picking Task</th>
                <th>
                  <button
                    type="button"
                    className="wh-sort-btn"
                    onClick={() => toggleSort('quantity')}
                  >
                    <span>Quantity</span>
                    <ArrowUpDown size={13} />
                  </button>
                </th>
                <th>
                  <button
                    type="button"
                    className="wh-sort-btn"
                    onClick={() => toggleSort('orderDate')}
                  >
                    <span>Order Date</span>
                    <ArrowUpDown size={13} />
                  </button>
                </th>
                <th>Order Status</th>
                <th>Assigned AMR</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    style={{ textAlign: 'center', padding: 32, color: '#64748b' }}
                  >
                    No orders match your current search or status filter.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => {
                  const orderIdentifier = order.databaseId ?? order.orderId;
                  const pendingAction = pendingOrders[orderIdentifier];
                  const isPending = Boolean(pendingAction);

                  return (
                    <tr key={order.orderId}>
                      <td>
                        <strong>{order.orderId}</strong>
                      </td>
                      <td>{order.customerName}</td>
                      <td>
                        <div style={{ fontWeight: 600 }}>
                          {order.pickingTaskNumber || order.product}
                        </div>
                        {order.pickingTaskStatus && (
                          <span
                            className={`wh-badge ${getTaskBadgeTone(
                              order.pickingTaskStatus
                            )}`}
                            style={{ marginTop: 4 }}
                          >
                            Task: {order.pickingTaskStatus}
                          </span>
                        )}
                      </td>
                      <td>
                        <strong>{order.quantity}</strong> units
                      </td>
                      <td>{formatTimestamp(order.orderDate)}</td>
                      <td>
                        <span
                          className={`wh-badge ${getOrderBadgeTone(
                            order.status
                          )}`}
                        >
                          {order.status}
                        </span>
                      </td>
                      <td>
                        {order.assignedAmr ? (
                          <span className="wh-badge cyan">
                            <Bot size={12} />
                            <span>{order.assignedAmr}</span>
                          </span>
                        ) : (
                          <span style={{ color: '#94a3b8', fontSize: 12.5 }}>
                            Unassigned
                          </span>
                        )}
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                          <button
                            type="button"
                            className="wh-btn wh-btn-outline wh-btn-sm"
                            onClick={() => setSelectedOrderId(order.orderId)}
                          >
                            <Eye size={14} />
                            <span>View Order</span>
                          </button>

                          {canCompletePicking(order) && (
                            <button
                              type="button"
                              className="wh-btn wh-btn-cyan wh-btn-sm"
                              disabled={isPending}
                              onClick={() =>
                                handleCompleteOrderPicking(order)
                              }
                            >
                              {pendingAction === 'complete_picking' ? (
                                <>
                                  <Loader2 size={14} className="spin" />
                                  <span>Completing...</span>
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 size={14} />
                                  <span>Complete Picking</span>
                                </>
                              )}
                            </button>
                          )}

                          {canStartPacking(order) && (
                            <button
                              type="button"
                              className="wh-btn wh-btn-primary wh-btn-sm"
                              disabled={isPending}
                              onClick={() => handleStartOrderPacking(order)}
                            >
                              {pendingAction === 'start_packing' ? (
                                <>
                                  <Loader2 size={14} className="spin" />
                                  <span>Starting Packing...</span>
                                </>
                              ) : (
                                <>
                                  <Box size={14} />
                                  <span>Start Packing</span>
                                </>
                              )}
                            </button>
                          )}

                          {canDispatchOrder(order) && (
                            <button
                              type="button"
                              className="wh-btn wh-btn-cyan wh-btn-sm"
                              disabled={isPending}
                              onClick={() =>
                                handleCompletePackingDispatch(order)
                              }
                            >
                              {pendingAction === 'dispatch' ? (
                                <>
                                  <Loader2 size={14} className="spin" />
                                  <span>Dispatching...</span>
                                </>
                              ) : (
                                <>
                                  <Truck size={14} />
                                  <span>Complete Packing / Dispatch</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedOrder && (
        <div
          className="wh-drawer-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedOrderId(null);
          }}
          role="dialog"
          aria-modal="true"
          aria-label={`Order ${selectedOrder.orderId} details`}
        >
          <aside className="wh-side-panel">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingBottom: 14,
                borderBottom: '1px solid #e2e8f0',
                marginBottom: 18,
              }}
            >
              <div>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: '#0284c7',
                    textTransform: 'uppercase',
                  }}
                >
                  Order Inspection
                </span>
                <h2 style={{ fontSize: 20, fontWeight: 800 }}>
                  {selectedOrder.orderId}
                </h2>
              </div>
              <button
                type="button"
                className="wh-icon-btn"
                onClick={() => setSelectedOrderId(null)}
                aria-label="Close order details"
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div
                className="wh-card"
                style={{ padding: 14, background: '#f8fafc' }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginBottom: 10,
                  }}
                >
                  <span
                    className={`wh-badge ${getOrderBadgeTone(
                      selectedOrder.status
                    )}`}
                  >
                    {selectedOrder.status}
                  </span>
                  <strong>
                    ₹{Number(selectedOrder.totalValue || 0).toLocaleString('en-IN')}
                  </strong>
                </div>
                <div style={{ fontWeight: 700, fontSize: 15 }}>
                  {selectedOrder.product}
                </div>
                <div style={{ fontSize: 13, color: '#475569', marginTop: 4 }}>
                  Quantity: <strong>{selectedOrder.quantity}</strong> · Task:{' '}
                  <strong>{selectedOrder.pickingTaskNumber || '—'}</strong> (
                  {selectedOrder.pickingTaskStatus || 'N/A'})
                </div>
              </div>

              <div className="wh-card" style={{ padding: 14 }}>
                <h4 style={{ fontSize: 13, marginBottom: 10 }}>
                  Customer Shipping Details
                </h4>
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                    fontSize: 13.5,
                  }}
                >
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <User size={15} color="#64748b" />
                    <span>{selectedOrder.customerName}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <Phone size={15} color="#64748b" />
                    <span>{selectedOrder.customerPhone || '—'}</span>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      gap: 8,
                      alignItems: 'flex-start',
                    }}
                  >
                    <MapPin
                      size={15}
                      color="#64748b"
                      style={{ marginTop: 2 }}
                    />
                    <span>{selectedOrder.deliveryAddress || '—'}</span>
                  </div>
                </div>
              </div>

              <div className="wh-card" style={{ padding: 14 }}>
                <h4 style={{ fontSize: 13, marginBottom: 10 }}>
                  Fulfillment Lifecycle &amp; Timestamps
                </h4>

                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                    fontSize: 13,
                    marginBottom: 14,
                  }}
                >
                  <div>
                    Assigned AMR:{' '}
                    <strong>{selectedOrder.assignedAmr || 'Unassigned'}</strong>
                  </div>
                  <div>
                    Task Status:{' '}
                    <strong>{selectedOrder.pickingTaskStatus || '—'}</strong>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Clock size={14} color="#64748b" />
                    <span>
                      Packing Started:{' '}
                      <strong>
                        {formatTimestamp(selectedOrder.packingStartedAt)}
                      </strong>
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Truck size={14} color="#64748b" />
                    <span>
                      Dispatched At:{' '}
                      <strong>
                        {formatTimestamp(selectedOrder.dispatchedAt)}
                      </strong>
                    </span>
                  </div>
                </div>

                {canCompletePicking(selectedOrder) && (
                  <button
                    type="button"
                    className="wh-btn wh-btn-cyan"
                    style={{ width: '100%' }}
                    disabled={Boolean(
                      pendingOrders[
                        selectedOrder.databaseId ?? selectedOrder.orderId
                      ]
                    )}
                    onClick={() => handleCompleteOrderPicking(selectedOrder)}
                  >
                    {pendingOrders[
                      selectedOrder.databaseId ?? selectedOrder.orderId
                    ] === 'complete_picking' ? (
                      <>
                        <Loader2 size={15} className="spin" />
                        <span>Completing Picking...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 size={15} />
                        <span>Complete Picking</span>
                      </>
                    )}
                  </button>
                )}

                {canStartPacking(selectedOrder) && (
                  <button
                    type="button"
                    className="wh-btn wh-btn-primary"
                    style={{ width: '100%' }}
                    disabled={Boolean(
                      pendingOrders[
                        selectedOrder.databaseId ?? selectedOrder.orderId
                      ]
                    )}
                    onClick={() => handleStartOrderPacking(selectedOrder)}
                  >
                    {pendingOrders[
                      selectedOrder.databaseId ?? selectedOrder.orderId
                    ] === 'start_packing' ? (
                      <>
                        <Loader2 size={15} className="spin" />
                        <span>Starting Packing...</span>
                      </>
                    ) : (
                      <>
                        <Box size={15} />
                        <span>Start Packing</span>
                      </>
                    )}
                  </button>
                )}

                {canDispatchOrder(selectedOrder) && (
                  <button
                    type="button"
                    className="wh-btn wh-btn-cyan"
                    style={{ width: '100%' }}
                    disabled={Boolean(
                      pendingOrders[
                        selectedOrder.databaseId ?? selectedOrder.orderId
                      ]
                    )}
                    onClick={() =>
                      handleCompletePackingDispatch(selectedOrder)
                    }
                  >
                    {pendingOrders[
                      selectedOrder.databaseId ?? selectedOrder.orderId
                    ] === 'dispatch' ? (
                      <>
                        <Loader2 size={15} className="spin" />
                        <span>Dispatching...</span>
                      </>
                    ) : (
                      <>
                        <Truck size={15} />
                        <span>Complete Packing / Dispatch</span>
                      </>
                    )}
                  </button>
                )}

                {!canCompletePicking(selectedOrder) &&
                  !canStartPacking(selectedOrder) &&
                  !canDispatchOrder(selectedOrder) && (
                    <p style={{ fontSize: 12.5, color: '#64748b' }}>
                      {selectedOrder.status === 'Dispatched'
                        ? 'Order has completed packing and has been dispatched.'
                        : selectedOrder.status === 'Cancelled'
                          ? 'This order has been cancelled.'
                          : 'Order transitions unlock sequentially: Picking Completed → Packing → Dispatched.'}
                    </p>
                  )}
              </div>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
