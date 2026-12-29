import { Check, Eye, Plus, ShoppingCart } from 'lucide-react';
import { formatPrice, parseCategory } from '../utils/formatters';
import ProductVisual from './ProductVisual';

export default function ProductCard({
  product,
  cartQuantity = 0,
  onAddToCart,
  onViewDetail,
  onSelectCategory,
}) {
  const { leaf, full } = parseCategory(product.category);
  const formattedPrice = formatPrice(product.price, product.currency);
  const brand = product.vendor || 'Independent Brand';

  return (
    <article className="product-card">
      <div
        className="product-card-media"
        onClick={() => onViewDetail(product)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onViewDetail(product);
          }
        }}
        aria-label={`View details for ${product.title}`}
      >
        <ProductVisual
          imageUrl={product.image_url}
          title={product.title}
          category={product.category}
          vendor={product.vendor}
          variant="card"
        />

        <span className="product-quick-view-pill">
          <Eye size={14} />
          <span>Quick View</span>
        </span>
      </div>

      <div className="product-card-body">
        <div className="product-card-meta">
          <button
            type="button"
            className="product-category-badge"
            title={full}
            onClick={() => onSelectCategory?.(product.category)}
          >
            {leaf}
          </button>
          <span className="product-brand-name" title={brand}>
            {brand}
          </span>
        </div>

        <h3 className="product-card-title">
          <button
            type="button"
            className="product-title-link"
            onClick={() => onViewDetail(product)}
            title={product.title}
          >
            {product.title}
          </button>
        </h3>

        <div className="product-card-footer">
          <div className="product-price-block">
            <span className="product-price">{formattedPrice}</span>
            {product.external_id && (
              <span className="product-sku-hint">{product.external_id}</span>
            )}
          </div>

          <button
            type="button"
            className={`btn ${
              cartQuantity > 0 ? 'btn-teal-soft' : 'btn-primary'
            } btn-add-cart`}
            onClick={() => onAddToCart(product, 1)}
            aria-label={`Add ${product.title} to cart`}
          >
            {cartQuantity > 0 ? (
              <>
                <Check size={15} />
                <span>In Cart ({cartQuantity})</span>
              </>
            ) : (
              <>
                <ShoppingCart size={15} />
                <span>Add to Cart</span>
              </>
            )}
          </button>
        </div>

        {cartQuantity > 0 && (
          <button
            type="button"
            className="add-another-link"
            onClick={() => onAddToCart(product, 1)}
          >
            <Plus size={13} />
            <span>Add one more</span>
          </button>
        )}
      </div>
    </article>
  );
}
