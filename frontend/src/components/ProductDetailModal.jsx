import { useEffect, useState } from 'react';
import {
  Check,
  Cpu,
  Minus,
  Plus,
  ShoppingCart,
  Tag,
  Truck,
  X,
  AlertCircle,
} from 'lucide-react';
import { fetchProductById } from '../services/api';
import { formatPrice, parseCategory } from '../utils/formatters';
import ProductVisual from './ProductVisual';

export default function ProductDetailModal({
  product,
  cartQuantity = 0,
  onClose,
  onAddToCart,
  onBuyNow,
  onSelectCategory,
}) {
  const [detail, setDetail] = useState(product);
  const [loading, setLoading] = useState(Boolean(product?.id));
  const [detailError, setDetailError] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);

  useEffect(() => {
    if (!product?.id) return;

    const controller = new AbortController();

    fetchProductById(product.id, { signal: controller.signal })
      .then((freshProduct) => {
        setDetail(freshProduct);
        setDetailError('');
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setDetailError(err.message);
        }
      })
      .finally(() => {
        setLoading(false);
      });

    return () => controller.abort();
  }, [product]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!product) return null;

  const active = detail || product;
  const { segments, full } = parseCategory(active.category);
  const formattedPrice = formatPrice(active.price, active.currency);

  const handleAdd = () => {
    onAddToCart(active, quantity);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1800);
  };

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-detail-title"
    >
      <div className="detail-modal">
        <button
          type="button"
          className="modal-close-btn"
          onClick={onClose}
          aria-label="Close product details"
        >
          <X size={20} />
        </button>

        <div className="detail-modal-grid">
          <div className="detail-media-col">
            <ProductVisual
              imageUrl={active.image_url}
              title={active.title}
              category={active.category}
              vendor={active.vendor}
              variant="detail"
            />
            <div className="detail-fulfillment-card">
              <div className="fulfillment-line">
                <Cpu size={16} className="text-blue" />
                <span>
                  <strong>AI-EdgeSync Ready:</strong> Indexed for automated bin
                  picking
                </span>
              </div>
              <div className="fulfillment-line">
                <Truck size={16} className="text-teal" />
                <span>
                  <strong>Order Tracking:</strong> 6-stage telemetry upon
                  dispatch
                </span>
              </div>
            </div>
          </div>

          <div className="detail-info-col">
            <div className="detail-breadcrumbs" title={full}>
              {segments.map((seg, idx) => (
                <span key={`${seg}-${idx}`} className="breadcrumb-part">
                  {idx > 0 && <span className="breadcrumb-sep">/</span>}
                  <span>{seg}</span>
                </span>
              ))}
            </div>

            <h2 id="product-detail-title" className="detail-title">
              {active.title}
            </h2>

            <div className="detail-brand-row">
              <span className="detail-brand-pill">
                <Tag size={13} />
                <span>Brand: {active.vendor || 'Unknown'}</span>
              </span>
              {active.external_id && (
                <span className="detail-sku-pill">SKU: {active.external_id}</span>
              )}
              {active.product_type && (
                <span className="detail-sku-pill">{active.product_type}</span>
              )}
            </div>

            <div className="detail-price-row">
              <span className="detail-price">{formattedPrice}</span>
              <span className="detail-stock-badge">Catalog Item #{active.id}</span>
            </div>

            {detailError && (
              <div className="inline-alert warning">
                <AlertCircle size={15} />
                <span>Using cached card summary ({detailError})</span>
              </div>
            )}

            <div className="detail-description-box">
              <h4>Product Description</h4>
              {loading && !active.description ? (
                <p className="muted-copy">Loading full specifications...</p>
              ) : active.description ? (
                <p className="detail-description-text">{active.description}</p>
              ) : (
                <p className="muted-copy">
                  No additional description provided in the catalog record.
                </p>
              )}
            </div>

            <div className="detail-purchase-controls">
              <div className="qty-stepper">
                <button
                  type="button"
                  className="qty-btn"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                >
                  <Minus size={15} />
                </button>
                <span className="qty-value">{quantity}</span>
                <button
                  type="button"
                  className="qty-btn"
                  onClick={() => setQuantity((q) => q + 1)}
                  aria-label="Increase quantity"
                >
                  <Plus size={15} />
                </button>
              </div>

              <button
                type="button"
                className="btn btn-primary btn-lg flex-1"
                onClick={handleAdd}
              >
                {justAdded ? (
                  <>
                    <Check size={18} />
                    <span>Added to Cart</span>
                  </>
                ) : (
                  <>
                    <ShoppingCart size={18} />
                    <span>
                      Add to Cart {cartQuantity > 0 ? `(${cartQuantity} in cart)` : ''}
                    </span>
                  </>
                )}
              </button>

              <button
                type="button"
                className="btn btn-teal btn-lg"
                onClick={() => {
                  onAddToCart(active, quantity);
                  onClose();
                  onBuyNow();
                }}
              >
                Buy Now
              </button>
            </div>

            <button
              type="button"
              className="filter-same-cat-link"
              onClick={() => {
                onSelectCategory(active.category);
                onClose();
              }}
            >
              Browse more products in {segments[segments.length - 1]}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
