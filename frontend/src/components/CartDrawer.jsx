import { useEffect } from 'react';
import {
  ArrowRight,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { formatPrice } from '../utils/formatters';
import ProductVisual from './ProductVisual';

export default function CartDrawer({
  isOpen,
  items,
  itemCount,
  subtotal,
  currency,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  onCheckout,
}) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const shippingFee = 0;
  const total = subtotal + shippingFee;

  return (
    <div
      className="drawer-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Cart"
    >
      <aside className="cart-drawer">
        <div className="cart-drawer-header">
          <div className="cart-drawer-title-group">
            <ShoppingBag size={20} className="text-blue" />
            <h2>Your Cart</h2>
            <span className="cart-count-pill">{itemCount}</span>
          </div>
          <button
            type="button"
            className="modal-close-btn static"
            onClick={onClose}
            aria-label="Close cart"
          >
            <X size={20} />
          </button>
        </div>

        <div className="cart-drawer-body">
          {items.length === 0 ? (
            <div className="cart-empty-state">
              <div className="state-icon-wrap">
                <ShoppingBag size={28} />
              </div>
              <h3>Your cart is empty</h3>
              <p>
                Add items from the AI-EdgeSync catalog to calculate totals and
                proceed to warehouse dispatch checkout.
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={onClose}
              >
                Browse Products
              </button>
            </div>
          ) : (
            <ul className="cart-items-list">
              {items.map((item) => {
                const lineTotal = (Number(item.price) || 0) * item.quantity;
                return (
                  <li key={item.id} className="cart-item-row">
                    <div className="cart-item-thumb">
                      <ProductVisual
                        imageUrl={item.image_url}
                        title={item.title}
                        category={item.category}
                        vendor={item.vendor}
                        variant="thumb"
                      />
                    </div>

                    <div className="cart-item-details">
                      <div className="cart-item-top">
                        <div>
                          <div className="cart-item-vendor">{item.vendor}</div>
                          <h4 className="cart-item-title">{item.title}</h4>
                        </div>
                        <button
                          type="button"
                          className="remove-item-btn"
                          onClick={() => onRemoveItem(item.id)}
                          aria-label={`Remove ${item.title}`}
                          title="Remove item"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>

                      <div className="cart-item-bottom">
                        <div className="qty-stepper compact">
                          <button
                            type="button"
                            className="qty-btn"
                            onClick={() =>
                              onUpdateQuantity(item.id, item.quantity - 1)
                            }
                            aria-label={`Decrease quantity of ${item.title}`}
                          >
                            <Minus size={13} />
                          </button>
                          <span className="qty-value">{item.quantity}</span>
                          <button
                            type="button"
                            className="qty-btn"
                            onClick={() =>
                              onUpdateQuantity(item.id, item.quantity + 1)
                            }
                            aria-label={`Increase quantity of ${item.title}`}
                          >
                            <Plus size={13} />
                          </button>
                        </div>

                        <div className="cart-item-price">
                          {formatPrice(lineTotal, item.currency)}
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="cart-drawer-footer">
            <div className="cart-totals-box">
              <div className="total-line">
                <span>Subtotal ({itemCount} items)</span>
                <span>{formatPrice(subtotal, currency)}</span>
              </div>
              <div className="total-line">
                <span>Smart Warehouse Fulfillment</span>
                <span className="text-teal font-medium">Free</span>
              </div>
              <div className="total-line grand-total">
                <span>Total</span>
                <span>{formatPrice(total, currency)}</span>
              </div>
            </div>

            <button
              type="button"
              className="btn btn-primary btn-lg btn-block"
              onClick={onCheckout}
            >
              <span>Proceed to Checkout</span>
              <ArrowRight size={18} />
            </button>

            <button
              type="button"
              className="clear-cart-link"
              onClick={onClearCart}
            >
              Clear all items
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
