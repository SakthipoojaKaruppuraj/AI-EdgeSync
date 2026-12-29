import { useMemo, useState } from 'react';
import {
  ArrowRight,
  FolderTree,
  Layers,
  Search,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { parseCategory } from '../utils/formatters';

export default function CategoriesDirectory({
  categories,
  loading,
  error,
  onSelectCategory,
  onRetry,
}) {
  const [filterText, setFilterText] = useState('');

  const groupedDepartments = useMemo(() => {
    const query = filterText.trim().toLowerCase();
    const map = new Map();

    categories.forEach((fullCategory) => {
      if (query && !fullCategory.toLowerCase().includes(query)) {
        return;
      }
      const { root, leaf, segments } = parseCategory(fullCategory);
      if (!map.has(root)) {
        map.set(root, []);
      }
      map.get(root).push({
        full: fullCategory,
        leaf,
        breadcrumb: segments.slice(1).join(' › ') || root,
      });
    });

    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [categories, filterText]);

  if (error) {
    return (
      <section className="page-section">
        <div className="container">
          <div className="state-panel error-panel" role="alert">
            <div className="state-icon-wrap error">
              <AlertCircle size={28} />
            </div>
            <h3>Unable to Load Categories</h3>
            <p>{error}</p>
            <button type="button" className="btn btn-primary" onClick={onRetry}>
              <RefreshCw size={16} />
              <span>Retry</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="page-section">
      <div className="container">
        <div className="section-header-row">
          <div>
            <div className="section-kicker">
              <FolderTree size={15} />
              <span>PostgreSQL Taxonomy</span>
            </div>
            <h2 className="section-heading">Product Categories</h2>
            <p className="section-subheading">
              Explore {categories.length} distinct Shopify product categories
              organized by top-level department.
            </p>
          </div>

          <div className="category-search-box">
            <Search size={16} className="search-icon" />
            <input
              type="search"
              className="category-filter-input"
              placeholder="Filter category names..."
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              aria-label="Filter categories"
            />
          </div>
        </div>

        {loading ? (
          <div className="departments-grid">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="department-card skeleton-card">
                <div className="skeleton-box skeleton-title" />
                <div className="skeleton-box skeleton-title-short" />
                <div className="skeleton-box skeleton-btn" />
              </div>
            ))}
          </div>
        ) : groupedDepartments.length === 0 ? (
          <div className="state-panel empty-panel">
            <div className="state-icon-wrap">
              <Layers size={28} />
            </div>
            <h3>No Matching Categories</h3>
            <p>Try a different department or category keyword.</p>
          </div>
        ) : (
          <div className="departments-grid">
            {groupedDepartments.map(([department, items]) => (
              <div key={department} className="department-card">
                <div className="department-card-header">
                  <div>
                    <h3 className="department-title">{department}</h3>
                    <span className="department-count">
                      {items.length}{' '}
                      {items.length === 1 ? 'category' : 'categories'}
                    </span>
                  </div>
                </div>

                <div className="department-tags">
                  {items.slice(0, 8).map((item) => (
                    <button
                      key={item.full}
                      type="button"
                      className="department-tag-btn"
                      title={item.full}
                      onClick={() => onSelectCategory(item.full)}
                    >
                      <span>{item.leaf}</span>
                      <ArrowRight size={13} />
                    </button>
                  ))}
                </div>

                {items.length > 8 && (
                  <p className="department-more-note">
                    +{items.length - 8} more subcategories available in the
                    Products filter dropdown
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
