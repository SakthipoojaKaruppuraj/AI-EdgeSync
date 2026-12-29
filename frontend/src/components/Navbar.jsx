import { useState } from 'react';
import {
  ShoppingCart,
  Menu,
  X,
  PackageCheck,
  Search,
  LayoutDashboard,
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'home', label: 'Home' },
  { id: 'products', label: 'Products' },
  { id: 'categories', label: 'Categories' },
  { id: 'orders', label: 'Track My Order' },
];

export default function Navbar({
  activeView,
  onNavigate,
  cartCount,
  onOpenCart,
  orderCount,
  backendStatus,
  onQuickSearchClick,
  onOpenWarehouse,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNav = (id) => {
    onNavigate(id);
    setMobileMenuOpen(false);
  };

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <button
          type="button"
          className="brand-button"
          onClick={() => handleNav('home')}
          aria-label="AI-EdgeSync Home"
        >
          <span className="brand-logo" aria-hidden="true">
            <svg
              width="28"
              height="28"
              viewBox="0 0 32 32"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <rect width="32" height="32" rx="9" fill="#2563EB" />
              <path
                d="M9 11.5L16 7.5L23 11.5V20.5L16 24.5L9 20.5V11.5Z"
                stroke="white"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path
                d="M16 7.5V16M16 16L23 11.5M16 16L9 11.5"
                stroke="#99F6E4"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <circle cx="16" cy="16" r="2.2" fill="#0D9488" stroke="white" strokeWidth="1.2" />
            </svg>
          </span>
          <span className="brand-text-group">
            <span className="brand-name">AI-EdgeSync</span>
            <span className="brand-tagline">Smart Fulfillment Store</span>
          </span>
        </button>

        <nav className="nav-links" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-link ${isActive ? 'is-active' : ''}`}
                onClick={() => handleNav(item.id)}
              >
                {item.label}
                {item.id === 'orders' && orderCount > 0 && (
                  <span className="nav-pill-count">{orderCount}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="nav-actions">
          <div
            className={`api-status-badge ${
              backendStatus === 'online'
                ? 'is-online'
                : backendStatus === 'offline'
                  ? 'is-offline'
                  : 'is-checking'
            }`}
            title={
              backendStatus === 'online'
                ? 'Connected to Express + PostgreSQL catalog API'
                : backendStatus === 'offline'
                  ? 'Backend API unreachable on localhost:5001'
                  : 'Checking backend connection...'
            }
          >
            <span className="status-dot" />
            <span className="status-label">
              {backendStatus === 'online'
                ? 'Live Catalog'
                : backendStatus === 'offline'
                  ? 'API Offline'
                  : 'Connecting'}
            </span>
          </div>

          <button
            type="button"
            className="icon-btn hide-desktop-search"
            onClick={onQuickSearchClick}
            aria-label="Search products"
            title="Search products"
          >
            <Search size={18} />
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={() => handleNav('orders')}
            aria-label="Track orders"
            title="Order tracking"
          >
            <PackageCheck size={18} />
          </button>

          <button
            type="button"
            className="warehouse-portal-btn"
            onClick={onOpenWarehouse}
            title="Open Warehouse Management Dashboard"
          >
            <LayoutDashboard size={16} />
            <span>Warehouse Ops</span>
          </button>

          <button
            type="button"
            className="cart-trigger-btn"
            onClick={onOpenCart}
            aria-label={`Open shopping cart, ${cartCount} items`}
          >
            <ShoppingCart size={18} />
            <span className="cart-trigger-label">Cart</span>
            <span className="cart-badge">{cartCount}</span>
          </button>

          <button
            type="button"
            className="mobile-menu-btn"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="mobile-nav-drawer">
          <div className="container mobile-nav-list">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`mobile-nav-link ${activeView === item.id ? 'is-active' : ''}`}
                onClick={() => handleNav(item.id)}
              >
                <span>{item.label}</span>
                {item.id === 'orders' && orderCount > 0 && (
                  <span className="nav-pill-count">{orderCount}</span>
                )}
              </button>
            ))}
            <button
              type="button"
              className="mobile-nav-link"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenWarehouse?.();
              }}
            >
              <span>Warehouse Dashboard</span>
              <LayoutDashboard size={16} />
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
