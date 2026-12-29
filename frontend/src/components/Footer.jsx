export default function Footer({ onNavigate, onOpenWarehouse }) {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div className="footer-brand">
          <div className="footer-logo-row">
            <span className="footer-brand-name">AI-EdgeSync</span>
            <span className="footer-pill">Smart Warehouse Commerce</span>
          </div>
          <p className="footer-desc">
            Agentic AI-Driven Decentralized Smart Warehouse Automation — live
            PostgreSQL product catalog storefront.
          </p>
        </div>

        <div className="footer-links">
          <button type="button" onClick={() => onNavigate('home')}>
            Home
          </button>
          <button type="button" onClick={() => onNavigate('products')}>
            Products
          </button>
          <button type="button" onClick={() => onNavigate('categories')}>
            Categories
          </button>
          <button type="button" onClick={() => onNavigate('orders')}>
            Track My Order
          </button>
          <button type="button" onClick={onOpenWarehouse}>
            Warehouse Dashboard
          </button>
        </div>
      </div>
    </footer>
  );
}
