import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  MapPin,
  PackageCheck,
  Phone,
  ShoppingBag,
  User,
} from 'lucide-react';
import { formatOrderTimestamp, formatPrice } from '../utils/formatters';

export default function OrderConfirmationPage({
  order,
  onTrackOrder,
  onContinueShopping,
}) {
  if (!order) {
    return (
      <section className="page-section">
        <div className="container">
          <div className="state-panel empty-panel">
            <h3>No Recent Order Found</h3>
            <p>Browse the catalog and place an order to see confirmation details.</p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={onContinueShopping}
            >
              Browse Products
            </button>
          </div>
        </div>
      </section>
    );
  }

  const isPreview = order.source === 'preview_placeholder';

  return (
    <section className="page-section">
      <div className="container">
        <div className="confirmation-card">
          <div className="confirmation-header">
            <div
              className={`confirmation-icon-circle ${
                isPreview ? 'is-preview' : 'is-confirmed'
              }`}
            >
              {isPreview ? <PackageCheck size={34} /> : <CheckCircle2 size={34} />}
            </div>

            <span
              className={`confirmation-badge ${
                isPreview ? 'is-preview' : 'is-confirmed'
              }`}
            >
              {isPreview
                ? 'Local Preview Placeholder (Order API Pending)'
                : 'Order Confirmed by Backend'}
            </span>

            <h2 className="confirmation-title">
              {isPreview
                ? 'Checkout Preview Recorded'
                : 'Thank You! Your Order Is Confirmed'}
            </h2>

            <div className="order-id-pill">
              <span>Order Reference ID:</span>
              <strong>{order.orderId}</strong>
            </div>

            <p className="confirmation-timestamp">
              Created {formatOrderTimestamp(order.createdAt)}
            </p>
          </div>

          {isPreview && (
            <div className="preview-placeholder-notice" role="status">
              <AlertTriangle size={18} className="shrink-0" />
              <div>
                <strong>Backend Order API Not Yet Available:</strong>{' '}
                {order.apiNote} This confirmation is a transparent local preview
                so you can verify the checkout flow and 6-stage warehouse
                tracking UI without inventing a server-side database record.
              </div>
            </div>
          )}

          <div className="confirmation-grid">
            <div className="confirmation-box">
              <h3>Delivery Details</h3>
              <div className="detail-list">
                <div className="detail-list-row">
                  <User size={16} className="text-muted" />
                  <span>{order.customer?.name}</span>
                </div>
                <div className="detail-list-row">
                  <Phone size={16} className="text-muted" />
                  <span>{order.customer?.phone}</span>
                </div>
                <div className="detail-list-row">
                  <MapPin size={16} className="text-muted" />
                  <span>{order.customer?.address}</span>
                </div>
                {order.customer?.notes && (
                  <div className="detail-list-note">
                    Note: {order.customer.notes}
                  </div>
                )}
              </div>
            </div>

            <div className="confirmation-box">
              <h3>Order Items ({order.items?.length || 0})</h3>
              <ul className="confirmation-items">
                {order.items?.map((item) => (
                  <li key={item.id}>
                    <span>
                      {item.title}{' '}
                      <strong className="text-muted">×{item.quantity}</strong>
                    </span>
                    <span>
                      {formatPrice(
                        (Number(item.price) || 0) * item.quantity,
                        item.currency
                      )}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="confirmation-total-row">
                <span>Total</span>
                <strong>{formatPrice(order.total, order.currency)}</strong>
              </div>
            </div>
          </div>

          <div className="confirmation-actions">
            <button
              type="button"
              className="btn btn-primary btn-lg"
              onClick={() => onTrackOrder(order.orderId)}
            >
              <span>Track My Order</span>
              <ArrowRight size={18} />
            </button>
            <button
              type="button"
              className="btn btn-secondary-outline btn-lg"
              onClick={onContinueShopping}
            >
              <ShoppingBag size={18} />
              <span>Continue Shopping</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
