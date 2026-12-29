import {
  ArrowRight,
  Cpu,
  Layers,
  ShieldCheck,
  Truck,
  Sparkles,
} from 'lucide-react';

export default function HeroBanner({
  totalCategories,
  loadedProductsCount,
  onShopNow,
  onBrowseCategories,
}) {
  return (
    <section className="hero-section">
      <div className="container">
        <div className="hero-card">
          <div className="hero-content">
            <div className="hero-eyebrow">
              <Sparkles size={14} />
              <span>Autonomous Edge-Synced Commerce</span>
            </div>

            <h1 className="hero-title">
              Curated Essentials,{' '}
              <span className="hero-title-accent">
                Fulfilled by Smart Warehouses
              </span>
            </h1>

            <p className="hero-subtitle">
              Shop our live PostgreSQL product catalog backed by AI-EdgeSync
              decentralized inventory routing, robotic picking, and end-to-end
              fulfillment visibility.
            </p>

            <div className="hero-cta-row">
              <button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={onShopNow}
              >
                <span>Explore Products</span>
                <ArrowRight size={18} />
              </button>
              <button
                type="button"
                className="btn btn-secondary-outline btn-lg"
                onClick={onBrowseCategories}
              >
                <Layers size={18} />
                <span>Browse Categories</span>
              </button>
            </div>

            <div className="hero-metrics">
              <div className="hero-metric">
                <span className="metric-value">1,000+</span>
                <span className="metric-label">Catalog SKUs</span>
              </div>
              <div className="hero-metric-divider" />
              <div className="hero-metric">
                <span className="metric-value">
                  {totalCategories > 0 ? totalCategories : '—'}
                </span>
                <span className="metric-label">Departments &amp; Categories</span>
              </div>
              <div className="hero-metric-divider" />
              <div className="hero-metric">
                <span className="metric-value">6-Stage</span>
                <span className="metric-label">Live Warehouse Sync</span>
              </div>
            </div>
          </div>

          <div className="hero-visual" aria-hidden="true">
            <div className="hero-visual-panel">
              <div className="visual-panel-header">
                <span className="panel-dot blue" />
                <span className="panel-dot teal" />
                <span className="panel-title">EdgeSync Fulfillment Network</span>
              </div>

              <div className="visual-feature-stack">
                <div className="visual-feature-card">
                  <div className="feature-icon-box blue">
                    <Cpu size={20} />
                  </div>
                  <div>
                    <div className="feature-title">Agentic Inventory Routing</div>
                    <div className="feature-desc">
                      Nearest warehouse node assigned automatically on checkout.
                    </div>
                  </div>
                </div>

                <div className="visual-feature-card">
                  <div className="feature-icon-box teal">
                    <Truck size={20} />
                  </div>
                  <div>
                    <div className="feature-title">6-Stage Order Telemetry</div>
                    <div className="feature-desc">
                      Order Placed through Picking, Packing, and Delivery.
                    </div>
                  </div>
                </div>

                <div className="visual-feature-card">
                  <div className="feature-icon-box slate">
                    <ShieldCheck size={20} />
                  </div>
                  <div>
                    <div className="feature-title">Verified PostgreSQL Catalog</div>
                    <div className="feature-desc">
                      {loadedProductsCount > 0
                        ? `${loadedProductsCount} active items synced for immediate browse.`
                        : 'Direct real-time sync with Express & PostgreSQL.'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
