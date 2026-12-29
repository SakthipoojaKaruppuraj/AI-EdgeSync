import { Search, SlidersHorizontal, X } from 'lucide-react';
import { formatCategoryOptionLabel, parseCategory } from '../utils/formatters';

export default function SearchFilterBar({
  searchInput,
  onSearchInputChange,
  selectedCategory,
  onCategoryChange,
  categories,
  categoriesLoading,
  resultCount,
  loading,
  onResetFilters,
  searchInputRef,
}) {
  const hasFilters = Boolean(searchInput.trim() || selectedCategory);
  const activeCategoryLabel = selectedCategory
    ? parseCategory(selectedCategory).leaf
    : '';

  return (
    <div className="filter-bar-card">
      <div className="filter-controls">
        <div className="search-input-wrap">
          <Search size={18} className="search-icon" aria-hidden="true" />
          <input
            ref={searchInputRef}
            type="search"
            className="search-input"
            placeholder="Search products by title (e.g., lamp, jacket, cat, camera)..."
            value={searchInput}
            onChange={(e) => onSearchInputChange(e.target.value)}
            aria-label="Search products"
          />
          {searchInput && (
            <button
              type="button"
              className="search-clear-btn"
              onClick={() => onSearchInputChange('')}
              aria-label="Clear search query"
            >
              <X size={16} />
            </button>
          )}
        </div>

        <div className="category-select-wrap">
          <SlidersHorizontal
            size={16}
            className="select-icon"
            aria-hidden="true"
          />
          <select
            className="category-select"
            value={selectedCategory}
            onChange={(e) => onCategoryChange(e.target.value)}
            aria-label="Filter by category"
            disabled={categoriesLoading && categories.length === 0}
          >
            <option value="">
              {categoriesLoading && categories.length === 0
                ? 'Loading categories...'
                : `All Categories (${categories.length})`}
            </option>
            {categories.map((cat) => (
              <option key={cat} value={cat} title={cat}>
                {formatCategoryOptionLabel(cat)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="filter-meta-row">
        <div className="filter-summary">
          {loading ? (
            <span className="summary-text">Syncing catalog from PostgreSQL...</span>
          ) : (
            <span className="summary-text">
              Showing <strong>{resultCount}</strong>{' '}
              {resultCount === 1 ? 'product' : 'products'}
              {resultCount === 100 ? ' (top 100 matches)' : ''}
            </span>
          )}

          {hasFilters && (
            <div className="active-chips">
              {searchInput.trim() && (
                <button
                  type="button"
                  className="filter-chip"
                  onClick={() => onSearchInputChange('')}
                >
                  <span>Search: &ldquo;{searchInput.trim()}&rdquo;</span>
                  <X size={13} />
                </button>
              )}
              {selectedCategory && (
                <button
                  type="button"
                  className="filter-chip teal"
                  onClick={() => onCategoryChange('')}
                  title={selectedCategory}
                >
                  <span>Category: {activeCategoryLabel}</span>
                  <X size={13} />
                </button>
              )}
            </div>
          )}
        </div>

        {hasFilters && (
          <button
            type="button"
            className="reset-link-btn"
            onClick={onResetFilters}
          >
            Clear all filters
          </button>
        )}
      </div>
    </div>
  );
}
