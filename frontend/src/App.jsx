import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, ShoppingBag } from 'lucide-react';
import {
  fetchCategories,
  fetchHealth,
  fetchProducts,
} from './services/api';
import { useCart } from './hooks/useCart';
import { useOrders } from './hooks/useOrders';
import Navbar from './components/Navbar';
import HeroBanner from './components/HeroBanner';
import SearchFilterBar from './components/SearchFilterBar';
import ProductGrid from './components/ProductGrid';
import CategoriesDirectory from './components/CategoriesDirectory';
import ProductDetailModal from './components/ProductDetailModal';
import CartDrawer from './components/CartDrawer';
import CheckoutPage from './components/CheckoutPage';
import OrderConfirmationPage from './components/OrderConfirmationPage';
import OrdersPage from './components/OrdersPage';
import Footer from './components/Footer';
import WarehouseDashboard from './components/warehouse/WarehouseDashboard';
import './App.css';

function isWarehouseRoute() {
  if (typeof window === 'undefined') return false;
  return (
    window.location.hash.startsWith('#/warehouse') ||
    window.location.pathname.startsWith('/warehouse')
  );
}

function getTrackedOrderIdFromUrl() {
  if (typeof window === 'undefined') return '';
  const match = window.location.hash.match(/^#\/track\/([^/?#]+)/i);
  if (match?.[1]) {
    return decodeURIComponent(match[1]);
  }
  const params = new URLSearchParams(window.location.search);
  return params.get('orderId') || '';
}

export default function App() {
  const [portalMode, setPortalMode] = useState(() =>
    isWarehouseRoute() ? 'warehouse' : 'storefront'
  );

  useEffect(() => {
    const handleLocationChange = () => {
      setPortalMode(isWarehouseRoute() ? 'warehouse' : 'storefront');
    };
    window.addEventListener('hashchange', handleLocationChange);
    window.addEventListener('popstate', handleLocationChange);
    return () => {
      window.removeEventListener('hashchange', handleLocationChange);
      window.removeEventListener('popstate', handleLocationChange);
    };
  }, []);

  const openWarehouseDashboard = useCallback(() => {
    window.location.hash = '#/warehouse';
    setPortalMode('warehouse');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openCustomerStorefront = useCallback(() => {
    if (window.location.pathname.startsWith('/warehouse')) {
      window.history.pushState({}, '', '/');
    }
    window.location.hash = '#/';
    setPortalMode('storefront');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  if (portalMode === 'warehouse') {
    return <WarehouseDashboard onSwitchToStorefront={openCustomerStorefront} />;
  }

  return <CustomerStorefront onOpenWarehouse={openWarehouseDashboard} />;
}

function CustomerStorefront({ onOpenWarehouse }) {
  const initialTrackedFromUrl = getTrackedOrderIdFromUrl();
  const [activeView, setActiveView] = useState(() =>
    initialTrackedFromUrl ||
    (typeof window !== 'undefined' && window.location.hash.startsWith('#/track'))
      ? 'orders'
      : 'home'
  );
  const [trackedOrderId, setTrackedOrderId] = useState(initialTrackedFromUrl);

  // Filters
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const requestKey = `${debouncedSearch}::${selectedCategory}::${reloadTick}`;

  // Catalog state (exclusively from PostgreSQL via Express API)
  const [productsState, setProductsState] = useState({
    key: '',
    products: [],
    error: '',
  });
  const [metaState, setMetaState] = useState({
    tick: -1,
    categories: [],
    error: '',
    backendStatus: 'checking',
  });

  const products = productsState.products;
  const productsLoading = productsState.key !== requestKey;
  const productsError = productsState.error;

  const categories = metaState.categories;
  const categoriesLoading = metaState.tick !== reloadTick;
  const categoriesError = metaState.error;
  const backendStatus = metaState.backendStatus;

  // Modals / Drawers / Confirmation
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [latestOrder, setLatestOrder] = useState(null);
  const [toastMessage, setToastMessage] = useState('');

  const catalogSectionRef = useRef(null);
  const searchInputRef = useRef(null);
  const toastTimerRef = useRef(null);

  const {
    items: cartItems,
    itemCount: cartCount,
    subtotal: cartSubtotal,
    currency: cartCurrency,
    addItem,
    updateQuantity,
    removeItem,
    clearCart,
  } = useCart();

  const { orders, addOrder } = useOrders();

  const cartQuantityById = useMemo(() => {
    const map = {};
    cartItems.forEach((item) => {
      map[item.id] = item.quantity;
    });
    return map;
  }, [cartItems]);

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
    }, 280);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Check backend health and load categories on mount / retry
  useEffect(() => {
    const controller = new AbortController();

    Promise.allSettled([
      fetchHealth(controller.signal),
      fetchCategories({ signal: controller.signal }),
    ]).then(([healthResult, categoriesResult]) => {
      if (controller.signal.aborted) return;

      const nextCategories =
        categoriesResult.status === 'fulfilled' ? categoriesResult.value : [];
      const nextCatError =
        categoriesResult.status === 'rejected' &&
        categoriesResult.reason?.name !== 'AbortError'
          ? categoriesResult.reason?.message || 'Unable to load categories'
          : '';

      const nextBackendStatus =
        healthResult.status === 'fulfilled' ? 'online' : 'offline';

      setMetaState((prev) => ({
        tick: reloadTick,
        categories:
          categoriesResult.status === 'fulfilled'
            ? nextCategories
            : prev.categories,
        error: nextCatError,
        backendStatus: nextBackendStatus,
      }));
    });

    return () => controller.abort();
  }, [reloadTick]);

  // Fetch products whenever filters or retry tick change
  useEffect(() => {
    const controller = new AbortController();

    fetchProducts({
      search: debouncedSearch,
      category: selectedCategory,
      signal: controller.signal,
    })
      .then(({ products: rows }) => {
        setProductsState({
          key: requestKey,
          products: rows,
          error: '',
        });
        setMetaState((prev) =>
          prev.backendStatus === 'online'
            ? prev
            : { ...prev, backendStatus: 'online' }
        );
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setProductsState({
            key: requestKey,
            products: [],
            error: err.message || 'Failed to fetch products from backend API.',
          });
          setMetaState((prev) => ({ ...prev, backendStatus: 'offline' }));
        }
      });

    return () => controller.abort();
  }, [debouncedSearch, selectedCategory, reloadTick, requestKey]);

  const showToast = useCallback((message) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToastMessage('');
    }, 2600);
  }, []);

  const handleAddToCart = useCallback(
    (product, quantity = 1) => {
      addItem(product, quantity);
      showToast(`Added "${product.title}" to cart`);
    },
    [addItem, showToast]
  );

  const handleNavigate = useCallback((view) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSelectCategoryAndBrowse = useCallback((categoryName) => {
    setSelectedCategory(categoryName);
    setActiveView('products');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleResetFilters = useCallback(() => {
    setSearchInput('');
    setDebouncedSearch('');
    setSelectedCategory('');
  }, []);

  const handleQuickSearchClick = useCallback(() => {
    if (activeView !== 'home' && activeView !== 'products') {
      setActiveView('products');
    }
    setTimeout(() => {
      catalogSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
      searchInputRef.current?.focus();
    }, 60);
  }, [activeView]);

  const handleOrderComplete = useCallback(
    (orderRecord) => {
      addOrder(orderRecord);
      setLatestOrder(orderRecord);
      setTrackedOrderId(orderRecord.orderId || '');
      clearCart();
      setActiveView('confirmation');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [addOrder, clearCart]
  );

  const handleTrackSpecificOrder = useCallback((orderId) => {
    const cleanId = String(orderId || '').trim();
    if (cleanId) {
      setTrackedOrderId(cleanId);
      window.location.hash = `#/track/${encodeURIComponent(cleanId)}`;
    }
    setActiveView('orders');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const isCatalogView = activeView === 'home' || activeView === 'products';

  return (
    <div className="app-shell">
      <Navbar
        activeView={activeView}
        onNavigate={handleNavigate}
        cartCount={cartCount}
        onOpenCart={() => setIsCartOpen(true)}
        orderCount={orders.length}
        backendStatus={backendStatus}
        onQuickSearchClick={handleQuickSearchClick}
        onOpenWarehouse={onOpenWarehouse}
      />

      <main className="main-content">
        {activeView === 'home' && (
          <HeroBanner
            totalCategories={categories.length}
            loadedProductsCount={products.length}
            onShopNow={() =>
              catalogSectionRef.current?.scrollIntoView({ behavior: 'smooth' })
            }
            onBrowseCategories={() => handleNavigate('categories')}
          />
        )}

        {isCatalogView && (
          <section
            ref={catalogSectionRef}
            className="catalog-section"
            aria-label="Product Catalog"
          >
            <div className="container">
              <div className="catalog-section-header">
                <div>
                  <span className="section-kicker-plain">
                    PostgreSQL Live Inventory
                  </span>
                  <h2 className="section-heading">
                    {selectedCategory
                      ? 'Filtered Catalog'
                      : activeView === 'products'
                        ? 'All Products'
                        : 'Featured Storefront Catalog'}
                  </h2>
                </div>
              </div>

              <SearchFilterBar
                searchInput={searchInput}
                onSearchInputChange={setSearchInput}
                selectedCategory={selectedCategory}
                onCategoryChange={setSelectedCategory}
                categories={categories}
                categoriesLoading={categoriesLoading}
                resultCount={products.length}
                loading={productsLoading}
                onResetFilters={handleResetFilters}
                searchInputRef={searchInputRef}
              />

              <ProductGrid
                products={products}
                loading={productsLoading}
                error={productsError}
                cartQuantityById={cartQuantityById}
                onAddToCart={handleAddToCart}
                onViewDetail={setSelectedProduct}
                onSelectCategory={handleSelectCategoryAndBrowse}
                onRetry={() => setReloadTick((t) => t + 1)}
                onResetFilters={handleResetFilters}
                hasActiveFilters={Boolean(
                  debouncedSearch.trim() || selectedCategory
                )}
              />
            </div>
          </section>
        )}

        {activeView === 'categories' && (
          <CategoriesDirectory
            categories={categories}
            loading={categoriesLoading}
            error={categoriesError}
            onSelectCategory={handleSelectCategoryAndBrowse}
            onRetry={() => setReloadTick((t) => t + 1)}
          />
        )}

        {activeView === 'checkout' && (
          <CheckoutPage
            items={cartItems}
            itemCount={cartCount}
            subtotal={cartSubtotal}
            currency={cartCurrency}
            onBackToShop={() => handleNavigate('products')}
            onOrderComplete={handleOrderComplete}
          />
        )}

        {activeView === 'confirmation' && (
          <OrderConfirmationPage
            order={latestOrder}
            onTrackOrder={handleTrackSpecificOrder}
            onContinueShopping={() => handleNavigate('products')}
          />
        )}

        {activeView === 'orders' && (
          <OrdersPage
            key={trackedOrderId || 'orders-lookup'}
            initialOrderId={trackedOrderId}
            recentOrders={orders}
            onBrowseProducts={() => handleNavigate('products')}
          />
        )}
      </main>

      <Footer onNavigate={handleNavigate} onOpenWarehouse={onOpenWarehouse} />

      {selectedProduct && (
        <ProductDetailModal
          key={selectedProduct.id}
          product={selectedProduct}
          cartQuantity={cartQuantityById[selectedProduct.id] || 0}
          onClose={() => setSelectedProduct(null)}
          onAddToCart={handleAddToCart}
          onBuyNow={() => handleNavigate('checkout')}
          onSelectCategory={handleSelectCategoryAndBrowse}
        />
      )}

      <CartDrawer
        isOpen={isCartOpen}
        items={cartItems}
        itemCount={cartCount}
        subtotal={cartSubtotal}
        currency={cartCurrency}
        onClose={() => setIsCartOpen(false)}
        onUpdateQuantity={updateQuantity}
        onRemoveItem={removeItem}
        onClearCart={clearCart}
        onCheckout={() => {
          setIsCartOpen(false);
          handleNavigate('checkout');
        }}
      />

      {toastMessage && (
        <div className="toast-banner" role="status" aria-live="polite">
          <CheckCircle2 size={17} className="text-teal shrink-0" />
          <span className="toast-text">{toastMessage}</span>
          <button
            type="button"
            className="toast-cart-link"
            onClick={() => {
              setToastMessage('');
              setIsCartOpen(true);
            }}
          >
            <ShoppingBag size={14} />
            <span>Cart ({cartCount})</span>
          </button>
        </div>
      )}
    </div>
  );
}
