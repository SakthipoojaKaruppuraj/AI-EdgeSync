import { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Info,
  MapPin,
  Phone,
  ShieldCheck,
  ShoppingBag,
  User,
} from 'lucide-react';
import { submitOrder } from '../services/api';
import { formatPrice } from '../utils/formatters';

export default function CheckoutPage({
  items,
  itemCount,
  subtotal,
  currency,
  onBackToShop,
  onOrderComplete,
}) {
  const [customerName, setCustomerName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const shippingFee = 0;
  const total = subtotal + shippingFee;

  const validate = () => {
    const errors = {};
    if (!customerName.trim() || customerName.trim().length < 2) {
      errors.customerName = 'Please enter the recipient full name.';
    }
    const digitsOnly = phoneNumber.replace(/\D/g, '');
    if (digitsOnly.length < 7 || digitsOnly.length > 15) {
      errors.phoneNumber = 'Please enter a valid contact phone number.';
    }
    if (!deliveryAddress.trim() || deliveryAddress.trim().length < 8) {
      errors.deliveryAddress =
        'Please enter a complete street, city, and postal delivery address.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const buildPreviewOrder = (reasonMessage) => {
    const randomSuffix = Math.floor(100000 + Math.random() * 900000);
    return {
      orderId: `PREVIEW-${randomSuffix}`,
      source: 'preview_placeholder',
      apiNote: reasonMessage,
      status: 'Order Placed',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      customer: {
        name: customerName.trim(),
        phone: phoneNumber.trim(),
        address: deliveryAddress.trim(),
        notes: deliveryNotes.trim(),
      },
      items: items.map((item) => ({ ...item })),
      subtotal,
      shipping: shippingFee,
      total,
      currency,
    };
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    if (!validate()) return;

    setSubmitting(true);

    const payload = {
      customerName: customerName.trim(),
      phoneNumber: phoneNumber.trim(),
      deliveryAddress: deliveryAddress.trim(),
      deliveryNotes: deliveryNotes.trim(),
      items: items.map((item) => ({
        productId: item.id,
        externalId: item.external_id,
        title: item.title,
        quantity: item.quantity,
        unitPrice: Number(item.price) || 0,
      })),
      subtotal,
      total,
      currency,
    };

    try {
      const result = await submitOrder(payload);

      if (result.outcome === 'created' && result.order) {
        const backendOrder = {
          orderId:
            result.order.orderId ||
            result.order.id ||
            `ORD-${Date.now().toString().slice(-6)}`,
          source: 'backend',
          apiNote: '',
          status: result.order.status || 'Order Placed',
          createdAt: result.order.created_at || new Date().toISOString(),
          updatedAt: result.order.updated_at || new Date().toISOString(),
          customer: {
            name: customerName.trim(),
            phone: phoneNumber.trim(),
            address: deliveryAddress.trim(),
            notes: deliveryNotes.trim(),
          },
          items: items.map((item) => ({ ...item })),
          subtotal,
          shipping: shippingFee,
          total,
          currency,
        };
        onOrderComplete(backendOrder);
        return;
      }

      // Backend order API (POST /api/orders) is not implemented yet:
      // Show a transparent local preview placeholder rather than inventing a backend success.
      const previewOrder = buildPreviewOrder(
        result.message ||
          'Backend order endpoint (POST /api/orders) is not yet available.'
      );
      onOrderComplete(previewOrder);
    } catch (err) {
      setSubmitError(
        err.message || 'Unable to submit order to the backend service.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <section className="page-section">
        <div className="container">
          <div className="state-panel empty-panel">
            <div className="state-icon-wrap">
              <ShoppingBag size={28} />
            </div>
            <h3>Your Checkout Cart is Empty</h3>
            <p>Add products from the catalog before proceeding to checkout.</p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={onBackToShop}
            >
              <ArrowLeft size={16} />
              <span>Return to Products</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="page-section">
      <div className="container">
        <button
          type="button"
          className="back-link-btn"
          onClick={onBackToShop}
        >
          <ArrowLeft size={16} />
          <span>Back to Shopping</span>
        </button>

        <div className="checkout-header">
          <h2 className="section-heading">Checkout &amp; Delivery</h2>
          <p className="section-subheading">
            Enter your delivery details to dispatch your order through the
            AI-EdgeSync fulfillment pipeline.
          </p>
        </div>

        <div className="checkout-layout">
          <form className="checkout-form-card" onSubmit={handleSubmit} noValidate>
            <div className="card-section-title">
              <MapPin size={18} className="text-blue" />
              <h3>Delivery Information</h3>
            </div>

            <div className="form-grid">
              <div className="form-field">
                <label htmlFor="checkout-name">
                  Customer Name <span className="required-star">*</span>
                </label>
                <div className="input-with-icon">
                  <User size={16} className="field-icon" />
                  <input
                    id="checkout-name"
                    type="text"
                    placeholder="e.g., Aarav Sharma"
                    value={customerName}
                    onChange={(e) => {
                      setCustomerName(e.target.value);
                      if (fieldErrors.customerName) {
                        setFieldErrors((prev) => ({ ...prev, customerName: '' }));
                      }
                    }}
                    className={fieldErrors.customerName ? 'has-error' : ''}
                    required
                  />
                </div>
                {fieldErrors.customerName && (
                  <span className="field-error">{fieldErrors.customerName}</span>
                )}
              </div>

              <div className="form-field">
                <label htmlFor="checkout-phone">
                  Phone Number <span className="required-star">*</span>
                </label>
                <div className="input-with-icon">
                  <Phone size={16} className="field-icon" />
                  <input
                    id="checkout-phone"
                    type="tel"
                    placeholder="e.g., +91 98765 43210"
                    value={phoneNumber}
                    onChange={(e) => {
                      setPhoneNumber(e.target.value);
                      if (fieldErrors.phoneNumber) {
                        setFieldErrors((prev) => ({ ...prev, phoneNumber: '' }));
                      }
                    }}
                    className={fieldErrors.phoneNumber ? 'has-error' : ''}
                    required
                  />
                </div>
                {fieldErrors.phoneNumber && (
                  <span className="field-error">{fieldErrors.phoneNumber}</span>
                )}
              </div>

              <div className="form-field full-span">
                <label htmlFor="checkout-address">
                  Delivery Address <span className="required-star">*</span>
                </label>
                <textarea
                  id="checkout-address"
                  rows={3}
                  placeholder="House / Flat No., Street, Landmark, City, State, PIN Code"
                  value={deliveryAddress}
                  onChange={(e) => {
                    setDeliveryAddress(e.target.value);
                    if (fieldErrors.deliveryAddress) {
                      setFieldErrors((prev) => ({
                        ...prev,
                        deliveryAddress: '',
                      }));
                    }
                  }}
                  className={fieldErrors.deliveryAddress ? 'has-error' : ''}
                  required
                />
                {fieldErrors.deliveryAddress && (
                  <span className="field-error">
                    {fieldErrors.deliveryAddress}
                  </span>
                )}
              </div>

              <div className="form-field full-span">
                <label htmlFor="checkout-notes">
                  Delivery Instructions <span className="optional-tag">(Optional)</span>
                </label>
                <input
                  id="checkout-notes"
                  type="text"
                  placeholder="Gate code, preferred delivery window, or drop-off note"
                  value={deliveryNotes}
                  onChange={(e) => setDeliveryNotes(e.target.value)}
                />
              </div>
            </div>

            <div className="checkout-info-banner">
              <Info size={16} className="text-blue shrink-0" />
              <span>
                Checkout submits directly to <code>POST /api/orders</code>. If
                the order API endpoint is not yet active on the backend, a
                clearly labeled local preview confirmation will be shown without
                forging a server record.
              </span>
            </div>

            {submitError && (
              <div className="inline-alert error" role="alert">
                <AlertCircle size={16} />
                <div>
                  <strong>Order Submission Error:</strong> {submitError}
                </div>
              </div>
            )}

            <div className="checkout-submit-row">
              <button
                type="submit"
                className="btn btn-primary btn-lg btn-block"
                disabled={submitting}
              >
                <CheckCircle2 size={18} />
                <span>
                  {submitting ? 'Submitting Order...' : 'Place Order'}
                </span>
              </button>
            </div>
          </form>

          <aside className="checkout-summary-card">
            <div className="card-section-title">
              <ShoppingBag size={18} className="text-teal" />
              <h3>Order Summary ({itemCount} items)</h3>
            </div>

            <ul className="summary-items-list">
              {items.map((item) => (
                <li key={item.id} className="summary-item-row">
                  <div className="summary-item-info">
                    <span className="summary-item-name">{item.title}</span>
                    <span className="summary-item-meta">
                      Qty {item.quantity} · {item.vendor}
                    </span>
                  </div>
                  <span className="summary-item-price">
                    {formatPrice(
                      (Number(item.price) || 0) * item.quantity,
                      item.currency
                    )}
                  </span>
                </li>
              ))}
            </ul>

            <div className="cart-totals-box">
              <div className="total-line">
                <span>Subtotal</span>
                <span>{formatPrice(subtotal, currency)}</span>
              </div>
              <div className="total-line">
                <span>Automated Dispatch</span>
                <span className="text-teal font-medium">Free</span>
              </div>
              <div className="total-line grand-total">
                <span>Order Total</span>
                <span>{formatPrice(total, currency)}</span>
              </div>
            </div>

            <div className="summary-trust-note">
              <ShieldCheck size={16} className="text-teal shrink-0" />
              <span>
                Real-time warehouse status tracking activates automatically on
                the Orders page.
              </span>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
