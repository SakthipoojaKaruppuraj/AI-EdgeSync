import { useState } from 'react';
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Info,
  MapPin,
  Package,
  Radio,
  ShoppingBag,
} from 'lucide-react';
import {
  WAREHOUSE_STAGES,
  useWarehouseSocket,
} from '../services/warehouseSocket';
import { formatOrderTimestamp, formatPrice } from '../utils/formatters';
import OrderStatusTracker from './OrderStatusTracker';

export default function OrdersPage({
  orders,
  onUpdateOrderStatus,
  onBrowseProducts,
}) {
  const [showSocketSpec, setShowSocketSpec] = useState(false);

  const { connectionState, endpoint, events } = useWarehouseSocket({
    onOrderStatusUpdate: (payload) => {
      if (payload?.orderId && payload?.status) {
        onUpdateOrderStatus(payload.orderId, payload.status);
      }
    },
  });

  return (
    <section className="page-section">
      <div className="container">
        <div className="section-header-row">
          <div>
            <div className="section-kicker">
              <Activity size={15} />
              <span>Decentralized Fulfillment Telemetry</span>
            </div>
            <h2 className="section-heading">Orders &amp; Warehouse Tracking</h2>
            <p className="section-subheading">
              Monitor real-time fulfillment across all six AI-EdgeSync autonomous
              warehouse stages.
            </p>
          </div>

          <div className="socket-status-group">
            <div className="socket-status-pill">
              <Radio size={15} className="text-teal" />
              <span>
                Socket.IO Stream:{' '}
                <strong>
                  {connectionState === 'connected' ? 'Live' : 'Ready (Standby)'}
                </strong>
              </span>
            </div>
            <button
              type="button"
              className="btn btn-secondary-outline btn-sm"
              onClick={() => setShowSocketSpec((prev) => !prev)}
            >
              <span>Integration Details</span>
              {showSocketSpec ? (
                <ChevronUp size={15} />
              ) : (
                <ChevronDown size={15} />
              )}
            </button>
          </div>
        </div>

        {showSocketSpec && (
          <div className="socket-spec-card">
            <div className="socket-spec-header">
              <Info size={16} className="text-blue" />
              <strong>Socket.IO Real-Time Integration Contract</strong>
            </div>
            <p>
              This view is pre-wired via <code>useWarehouseSocket()</code> to
              subscribe to <code>{endpoint}</code> events without altering
              existing REST endpoints.
            </p>
            <div className="socket-spec-grid">
              <div>
                <span className="spec-label">Room Event</span>
                <code>{events.subscribeOrder}</code>
              </div>
              <div>
                <span className="spec-label">Status Event</span>
                <code>{events.statusUpdated}</code>
              </div>
              <div>
                <span className="spec-label">Supported Stages</span>
                <code>{WAREHOUSE_STAGES.map((s) => s.key).join(' → ')}</code>
              </div>
            </div>
          </div>
        )}

        {orders.length === 0 ? (
          <div className="orders-empty-wrapper">
            <div className="state-panel empty-panel">
              <div className="state-icon-wrap">
                <Package size={28} />
              </div>
              <h3>No Orders Placed Yet</h3>
              <p>
                Once you place an order through Checkout, it will appear here
                with live warehouse stage tracking.
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={onBrowseProducts}
              >
                <ShoppingBag size={16} />
                <span>Start Shopping</span>
              </button>
            </div>

            <div className="pipeline-blueprint-card">
              <div className="blueprint-header">
                <h3>Warehouse Fulfillment Pipeline Preview</h3>
                <span className="blueprint-badge">Socket.IO Ready Components</span>
              </div>
              <p className="blueprint-sub">
                All orders progress through these six standardized fulfillment
                stages:
              </p>
              <OrderStatusTracker currentStatus="Order Placed" />
            </div>
          </div>
        ) : (
          <div className="orders-list">
            {orders.map((order) => {
              const isPreview = order.source === 'preview_placeholder';
              return (
                <article key={order.orderId} className="order-tracking-card">
                  <div className="order-card-header">
                    <div className="order-id-block">
                      <div className="order-title-line">
                        <h3>Order {order.orderId}</h3>
                        <span
                          className={`order-source-badge ${
                            isPreview ? 'is-preview' : 'is-backend'
                          }`}
                        >
                          {isPreview
                            ? 'Local Preview (API Pending)'
                            : 'Backend Synced'}
                        </span>
                      </div>
                      <span className="order-date-meta">
                        Placed {formatOrderTimestamp(order.createdAt)}
                      </span>
                    </div>

                    <div className="order-total-pill">
                      <span>Current Stage:</span>
                      <strong className="text-blue">{order.status}</strong>
                      <span className="dot-sep">·</span>
                      <strong>
                        {formatPrice(order.total, order.currency)}
                      </strong>
                    </div>
                  </div>

                  <div className="order-customer-strip">
                    <div className="customer-strip-item">
                      <MapPin size={14} className="text-muted" />
                      <span>
                        <strong>{order.customer?.name}</strong> —{' '}
                        {order.customer?.address} ({order.customer?.phone})
                      </span>
                    </div>
                    <div className="customer-strip-items-count">
                      {order.items?.length || 0}{' '}
                      {(order.items?.length || 0) === 1 ? 'item' : 'items'}
                    </div>
                  </div>

                  <OrderStatusTracker
                    currentStatus={order.status}
                    isPreview={isPreview}
                    onPreviewStageChange={(nextStage) =>
                      onUpdateOrderStatus(order.orderId, nextStage)
                    }
                  />
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
