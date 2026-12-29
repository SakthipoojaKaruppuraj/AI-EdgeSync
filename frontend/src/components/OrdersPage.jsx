import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Bot,
  Clock,
  Loader2,
  Package,
  PackageSearch,
  Radio,
  RefreshCw,
  Search,
  ShoppingBag,
  User,
} from 'lucide-react';
import { trackCustomerOrder } from '../services/api';
import { useWarehouseSocket } from '../services/warehouseSocket';
import { deriveOrderProgress } from '../utils/orderProgress';
import { formatOrderTimestamp, formatPrice } from '../utils/formatters';
import OrderStatusTracker from './OrderStatusTracker';

function isEventForTrackedOrder(payload, trackedOrder) {
  if (!payload || !trackedOrder) return false;

  const trackedId = String(trackedOrder.orderId || '').toUpperCase();
  const payloadOrderNum = String(
    payload.order_number || payload.orderNumber || payload.orderId || ''
  ).toUpperCase();

  if (payloadOrderNum && payloadOrderNum === trackedId) {
    return true;
  }

  const task = trackedOrder.pickingTask;
  if (task) {
    if (
      payload.taskId != null &&
      task.id != null &&
      Number(payload.taskId) === Number(task.id)
    ) {
      return true;
    }
    if (payload.taskNumber && payload.taskNumber === task.taskNumber) {
      return true;
    }
    if (
      payload.robotCode &&
      task.assignedRobot &&
      payload.robotCode === task.assignedRobot
    ) {
      return true;
    }
  }

  return false;
}

export default function OrdersPage({
  initialOrderId = '',
  recentOrders = [],
  onBrowseProducts,
}) {
  const [orderIdInput, setOrderIdInput] = useState(initialOrderId);
  const [trackedOrder, setTrackedOrder] = useState(null);
  const [loading, setLoading] = useState(Boolean(initialOrderId));
  const [errorState, setErrorState] = useState(null);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  const trackedOrderRef = useRef(null);
  const abortRef = useRef(null);
  const refreshInFlightRef = useRef(false);
  const queuedRefreshRef = useRef(false);

  useEffect(() => {
    trackedOrderRef.current = trackedOrder;
  }, [trackedOrder]);

  const fetchTrackedOrder = useCallback(
    async (rawOrderId, { silent = false } = {}) => {
      const cleanedId = String(rawOrderId || '').trim();
      if (!cleanedId) {
        setErrorState({
          kind: 'validation',
          message: 'Please enter your Order ID (e.g., ORD-1798536325862-8DB26847).',
        });
        return;
      }

      if (silent && refreshInFlightRef.current) {
        queuedRefreshRef.current = true;
        return;
      }

      if (!silent && abortRef.current) {
        abortRef.current.abort();
      }

      const controller = new AbortController();
      if (!silent) {
        abortRef.current = controller;
        setLoading(true);
        setErrorState(null);
      }

      refreshInFlightRef.current = true;

      try {
        do {
          queuedRefreshRef.current = false;
          const targetId = silent
            ? trackedOrderRef.current?.orderId || cleanedId
            : cleanedId;

          const data = await trackCustomerOrder(targetId, {
            signal: controller.signal,
          });
          setTrackedOrder(data);
          setErrorState(null);
          setLastSyncedAt(new Date().toISOString());
        } while (queuedRefreshRef.current && silent);
      } catch (err) {
        if (err.name === 'AbortError') return;
        const msg = err.message || 'Unable to fetch order tracking details.';
        const isNotFound = msg.toLowerCase().includes('not found');
        const isValidation = msg.toLowerCase().includes('valid order id');

        if (!silent) {
          setTrackedOrder(null);
          setErrorState({
            kind: isNotFound
              ? 'not_found'
              : isValidation
                ? 'validation'
                : 'network',
            message: msg,
          });
        }
      } finally {
        refreshInFlightRef.current = false;
        if (!silent) {
          setLoading(false);
        }
      }
    },
    []
  );

  // Automatically load initialOrderId if provided (e.g., from Order Confirmation)
  useEffect(() => {
    if (!initialOrderId) return;
    const controller = new AbortController();

    trackCustomerOrder(initialOrderId, { signal: controller.signal })
      .then((data) => {
        setTrackedOrder(data);
        setErrorState(null);
        setLastSyncedAt(new Date().toISOString());
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        const msg = err.message || 'Unable to fetch order tracking details.';
        const isNotFound = msg.toLowerCase().includes('not found');
        const isValidation = msg.toLowerCase().includes('valid order id');
        setTrackedOrder(null);
        setErrorState({
          kind: isNotFound
            ? 'not_found'
            : isValidation
              ? 'validation'
              : 'network',
          message: msg,
        });
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [initialOrderId]);

  // Cleanup any in-flight request on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  // Real-time Socket.IO updates filtered to the currently tracked order
  const handleSocketEvent = useCallback(
    (payload) => {
      const current = trackedOrderRef.current;
      if (!current) return;
      if (isEventForTrackedOrder(payload, current)) {
        fetchTrackedOrder(current.orderId, { silent: true });
      }
    },
    [fetchTrackedOrder]
  );

  const { connectionState } = useWarehouseSocket({
    onOrderUpdated: handleSocketEvent,
    onAmrAssigned: handleSocketEvent,
    onPickingTaskUpdated: handleSocketEvent,
    onAmrMovement: handleSocketEvent,
    onAmrNegotiation: handleSocketEvent,
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    fetchTrackedOrder(orderIdInput);
  };

  const backendRecentOrders = recentOrders.filter(
    (o) => o?.orderId && String(o.orderId).startsWith('ORD-')
  );

  const progress = trackedOrder ? deriveOrderProgress(trackedOrder) : null;

  return (
    <section className="page-section">
      <div className="container">
        <div className="section-header-row">
          <div>
            <div className="section-kicker">
              <Activity size={15} />
              <span>Real-Time Fulfillment Tracking</span>
            </div>
            <h2 className="section-heading">Track My Order</h2>
            <p className="section-subheading">
              Enter your AI-EdgeSync Order ID to view live warehouse progress
              backed by PostgreSQL and Socket.IO.
            </p>
          </div>

          <div className="socket-status-group">
            <div
              className={`socket-status-pill ${
                connectionState === 'connected'
                  ? 'is-live'
                  : connectionState === 'disconnected'
                    ? 'is-offline'
                    : ''
              }`}
            >
              <Radio size={15} />
              <span>
                Live Updates:{' '}
                <strong>
                  {connectionState === 'connected'
                    ? 'Connected'
                    : connectionState === 'disconnected'
                      ? 'Reconnecting...'
                      : 'Connecting...'}
                </strong>
              </span>
            </div>
          </div>
        </div>

        <form className="track-lookup-card" onSubmit={handleSubmit} noValidate>
          <div className="track-lookup-row">
            <div className="track-input-wrap">
              <Search size={18} className="search-icon" aria-hidden="true" />
              <input
                type="text"
                className="track-order-input"
                placeholder="Enter Order ID (e.g., ORD-1798536325862-8DB26847)"
                value={orderIdInput}
                onChange={(e) => setOrderIdInput(e.target.value)}
                aria-label="Order ID"
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 size={17} className="spin" />
                  <span>Tracking...</span>
                </>
              ) : (
                <>
                  <Search size={17} />
                  <span>Track Order</span>
                </>
              )}
            </button>
          </div>

          {backendRecentOrders.length > 0 && (
            <div className="recent-order-chips">
              <span className="recent-chips-label">Your recent orders:</span>
              {backendRecentOrders.slice(0, 5).map((item) => (
                <button
                  key={item.orderId}
                  type="button"
                  className={`recent-order-chip ${
                    trackedOrder?.orderId === item.orderId ? 'is-active' : ''
                  }`}
                  onClick={() => {
                    setOrderIdInput(item.orderId);
                    fetchTrackedOrder(item.orderId);
                  }}
                >
                  {item.orderId}
                </button>
              ))}
            </div>
          )}
        </form>

        {loading && !trackedOrder && (
          <div className="state-panel empty-panel" aria-busy="true">
            <div className="state-icon-wrap">
              <Loader2 size={28} className="spin" />
            </div>
            <h3>Retrieving Order Progress</h3>
            <p>Fetching live order, inventory, and AMR task status from PostgreSQL...</p>
          </div>
        )}

        {errorState && !loading && (
          <div
            className={`state-panel ${
              errorState.kind === 'network' ? 'error-panel' : 'empty-panel'
            }`}
            role="alert"
          >
            <div
              className={`state-icon-wrap ${
                errorState.kind === 'network' ? 'error' : ''
              }`}
            >
              {errorState.kind === 'not_found' ? (
                <PackageSearch size={28} />
              ) : (
                <AlertCircle size={28} />
              )}
            </div>
            <h3>
              {errorState.kind === 'not_found'
                ? 'Order Not Found'
                : errorState.kind === 'validation'
                  ? 'Invalid Order ID'
                  : 'Unable to Connect'}
            </h3>
            <p>{errorState.message}</p>
            {errorState.kind === 'network' && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => fetchTrackedOrder(orderIdInput)}
              >
                <RefreshCw size={16} />
                <span>Retry Lookup</span>
              </button>
            )}
          </div>
        )}

        {!trackedOrder && !loading && !errorState && (
          <div className="state-panel empty-panel">
            <div className="state-icon-wrap">
              <Package size={28} />
            </div>
            <h3>Enter Your Order ID to Track Progress</h3>
            <p>
              Paste the Order ID from your checkout confirmation (e.g.,{' '}
              <code>ORD-...</code>) to watch live fulfillment stages update
              automatically.
            </p>
            <button
              type="button"
              className="btn btn-secondary-outline"
              onClick={onBrowseProducts}
            >
              <ShoppingBag size={16} />
              <span>Browse Storefront</span>
            </button>
          </div>
        )}

        {trackedOrder && (
          <div className="order-tracking-card">
            <div className="order-card-header">
              <div className="order-id-block">
                <div className="order-title-line">
                  <h3>Order {trackedOrder.orderId}</h3>
                  <span
                    className={`order-source-badge ${
                      trackedOrder.status === 'Cancelled'
                        ? 'is-cancelled'
                        : 'is-backend'
                    }`}
                  >
                    {trackedOrder.status}
                  </span>
                </div>

                <div className="tracking-meta-row">
                  <span>
                    <User size={13} />
                    <strong>{trackedOrder.customerName}</strong>
                  </span>
                  <span className="dot-sep">·</span>
                  <span>
                    Placed {formatOrderTimestamp(trackedOrder.createdAt)}
                  </span>
                  <span className="dot-sep">·</span>
                  <span>
                    <Clock size={13} />
                    Last updated{' '}
                    {formatOrderTimestamp(
                      trackedOrder.updatedAt || lastSyncedAt
                    )}
                  </span>
                </div>
              </div>

              <div className="order-total-pill">
                <span>Current Progress:</span>
                <strong className="text-blue">
                  {progress?.currentStageLabel}
                </strong>
                <span className="dot-sep">·</span>
                <strong>
                  {formatPrice(trackedOrder.total, trackedOrder.currency)}
                </strong>
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: 28, height: 28 }}
                  onClick={() => fetchTrackedOrder(trackedOrder.orderId, { silent: true })}
                  title="Refresh order status"
                  aria-label="Refresh order status"
                >
                  <RefreshCw size={13} />
                </button>
              </div>
            </div>

            <div className="order-customer-strip">
              <div className="customer-strip-item">
                <Bot size={15} className="text-blue" />
                {trackedOrder.pickingTask?.assignedRobot ? (
                  <span>
                    Assigned Robot:{' '}
                    <strong>{trackedOrder.pickingTask.assignedRobot}</strong>
                    {trackedOrder.pickingTask.amrStatus &&
                      ` (${trackedOrder.pickingTask.amrStatus})`}
                    {' · '}Task:{' '}
                    <strong>{trackedOrder.pickingTask.taskNumber}</strong> (
                    {trackedOrder.pickingTask.status})
                  </span>
                ) : (
                  <span>
                    {trackedOrder.status === 'Cancelled'
                      ? 'Order cancelled before/during fulfillment.'
                      : 'Awaiting AMR assignment — picking task queued for robot negotiation.'}
                  </span>
                )}
              </div>

              <div className="customer-strip-items-count">
                {trackedOrder.items?.length || 0}{' '}
                {(trackedOrder.items?.length || 0) === 1 ? 'item' : 'items'}
              </div>
            </div>

            <OrderStatusTracker order={trackedOrder} />

            <div className="tracked-items-section">
              <h4>Ordered Items</h4>
              <div className="tracked-items-list">
                {trackedOrder.items?.map((item, idx) => (
                  <div key={`${item.title}-${idx}`} className="tracked-item-row">
                    <div>
                      <div className="tracked-item-title">{item.title}</div>
                      <div className="tracked-item-meta">
                        Qty: <strong>{item.quantity}</strong> · Unit:{' '}
                        {formatPrice(item.unitPrice, trackedOrder.currency)}
                      </div>
                    </div>
                    <div className="tracked-item-total">
                      {formatPrice(item.lineTotal, trackedOrder.currency)}
                    </div>
                  </div>
                ))}
              </div>
              <div className="tracked-totals-footer">
                <span>Order Total</span>
                <strong>
                  {formatPrice(trackedOrder.total, trackedOrder.currency)}
                </strong>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
