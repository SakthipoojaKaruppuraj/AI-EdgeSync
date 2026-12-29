import { AlertCircle, PackageSearch, RefreshCw, RotateCcw } from 'lucide-react';
import ProductCard from './ProductCard';

function ProductSkeletonCard() {
  return (
    <div className="product-card skeleton-card" aria-hidden="true">
      <div className="skeleton-box skeleton-media" />
      <div className="product-card-body">
        <div className="skeleton-row">
          <div className="skeleton-box skeleton-pill" />
          <div className="skeleton-box skeleton-brand" />
        </div>
        <div className="skeleton-box skeleton-title" />
        <div className="skeleton-box skeleton-title-short" />
        <div className="skeleton-footer">
          <div className="skeleton-box skeleton-price" />
          <div className="skeleton-box skeleton-btn" />
        </div>
      </div>
    </div>
  );
}

export default function ProductGrid({
  products,
  loading,
  error,
  cartQuantityById,
  onAddToCart,
  onViewDetail,
  onSelectCategory,
  onRetry,
  onResetFilters,
  hasActiveFilters,
}) {
  if (error) {
    return (
      <div className="state-panel error-panel" role="alert">
        <div className="state-icon-wrap error">
          <AlertCircle size={28} />
        </div>
        <h3>Unable to Load Products</h3>
        <p>{error}</p>
        <p className="state-hint">
          Verify the Express server is running on{' '}
          <code>http://localhost:5001</code> and PostgreSQL is connected.
        </p>
        <button type="button" className="btn btn-primary" onClick={onRetry}>
          <RefreshCw size={16} />
          <span>Retry Connection</span>
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="product-grid" aria-busy="true" aria-label="Loading products">
        {Array.from({ length: 8 }).map((_, index) => (
          <ProductSkeletonCard key={index} />
        ))}
      </div>
    );
  }

  if (!products || products.length === 0) {
    return (
      <div className="state-panel empty-panel">
        <div className="state-icon-wrap">
          <PackageSearch size={28} />
        </div>
        <h3>No Matching Products Found</h3>
        <p>
          {hasActiveFilters
            ? 'No items in the PostgreSQL catalog matched your current search or category filter.'
            : 'The product catalog returned 0 items.'}
        </p>
        {hasActiveFilters && (
          <button
            type="button"
            className="btn btn-secondary-outline"
            onClick={onResetFilters}
          >
            <RotateCcw size={16} />
            <span>Reset Search &amp; Filters</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="product-grid">
      {products.map((product) => (
        <ProductCard
          key={product.id}
          product={product}
          cartQuantity={cartQuantityById[product.id] || 0}
          onAddToCart={onAddToCart}
          onViewDetail={onViewDetail}
          onSelectCategory={onSelectCategory}
        />
      ))}
    </div>
  );
}
