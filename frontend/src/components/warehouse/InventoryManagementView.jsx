import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  Boxes,
  Coffee,
  Cpu,
  Droplets,
  Eye,
  HeartPulse,
  Package,
  PawPrint,
  Plus,
  ScanBarcode,
  Search,
  ThermometerSnowflake,
  X,
} from 'lucide-react';

const ICON_MAP = {
  ThermometerSnowflake,
  Coffee,
  Cpu,
  HeartPulse,
  ScanBarcode,
  PawPrint,
  BatteryCharging,
  Droplets,
  Package,
};

function getStockStatus(item) {
  if (item.availableStock <= Math.floor(item.reorderPoint * 0.5)) {
    return { label: 'Critical Low', tone: 'red' };
  }
  if (item.availableStock <= item.reorderPoint) {
    return { label: 'Low Stock', tone: 'orange' };
  }
  return { label: 'In Stock', tone: 'green' };
}

export default function InventoryManagementView({
  inventory,
  globalSearch,
  onRestockProduct,
}) {
  const [localSearch, setLocalSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [onlyLowStock, setOnlyLowStock] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState(null);

  const categories = useMemo(
    () => ['All', ...new Set(inventory.map((i) => i.category))],
    [inventory]
  );

  const effectiveQuery = (localSearch || globalSearch).trim().toLowerCase();

  const filteredItems = useMemo(() => {
    return inventory.filter((item) => {
      if (categoryFilter !== 'All' && item.category !== categoryFilter) {
        return false;
      }
      if (onlyLowStock && item.availableStock > item.reorderPoint) {
        return false;
      }
      if (!effectiveQuery) return true;
      return (
        item.name.toLowerCase().includes(effectiveQuery) ||
        item.id.toLowerCase().includes(effectiveQuery) ||
        item.category.toLowerCase().includes(effectiveQuery)
      );
    });
  }, [inventory, categoryFilter, onlyLowStock, effectiveQuery]);

  const totalUnits = inventory.reduce((s, i) => s + i.totalStock, 0);
  const reservedUnits = inventory.reduce((s, i) => s + i.reservedStock, 0);
  const availableUnits = inventory.reduce((s, i) => s + i.availableStock, 0);
  const lowStockCount = inventory.filter(
    (i) => i.availableStock <= i.reorderPoint
  ).length;

  const selectedItem =
    inventory.find((i) => i.id === selectedProductId) || null;

  return (
    <>
      <div className="wh-kpi-grid">
        <div className="wh-kpi-card">
          <div>
            <div className="wh-kpi-label">Catalog SKUs</div>
            <div className="wh-kpi-value">{inventory.length}</div>
            <div className="wh-kpi-meta">Tracked warehouse items</div>
          </div>
          <div className="wh-kpi-icon blue">
            <Boxes size={20} />
          </div>
        </div>
        <div className="wh-kpi-card">
          <div>
            <div className="wh-kpi-label">Total Stock Units</div>
            <div className="wh-kpi-value">{totalUnits}</div>
            <div className="wh-kpi-meta">Physical bin count</div>
          </div>
          <div className="wh-kpi-icon cyan">
            <Package size={20} />
          </div>
        </div>
        <div className="wh-kpi-card">
          <div>
            <div className="wh-kpi-label">Reserved Units</div>
            <div className="wh-kpi-value">{reservedUnits}</div>
            <div className="wh-kpi-meta">{availableUnits} available to pick</div>
          </div>
          <div className="wh-kpi-icon green">
            <ScanBarcode size={20} />
          </div>
        </div>
        <div className="wh-kpi-card">
          <div>
            <div className="wh-kpi-label">Low-Stock Alerts</div>
            <div className="wh-kpi-value">{lowStockCount}</div>
            <div className="wh-kpi-meta">At or below reorder threshold</div>
          </div>
          <div className="wh-kpi-icon orange">
            <AlertTriangle size={20} />
          </div>
        </div>
      </div>

      <div className="wh-card">
        <div className="wh-toolbar">
          <div className="wh-toolbar-filters">
            <div style={{ position: 'relative' }}>
              <Search
                size={15}
                style={{ position: 'absolute', left: 11, top: 11, color: '#64748b' }}
              />
              <input
                type="search"
                className="wh-input"
                style={{ paddingLeft: 34, minWidth: 240 }}
                placeholder="Search SKU or product name..."
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                aria-label="Search inventory products"
              />
            </div>

            <select
              className="wh-select"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter inventory by category"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === 'All' ? 'All Categories' : cat}
                </option>
              ))}
            </select>

            <button
              type="button"
              className={`wh-btn wh-btn-sm ${
                onlyLowStock ? 'wh-btn-danger' : 'wh-btn-outline'
              }`}
              onClick={() => setOnlyLowStock((prev) => !prev)}
            >
              <AlertTriangle size={14} />
              <span>{onlyLowStock ? 'Showing Low-Stock Only' : 'Low-Stock Filter'}</span>
            </button>
          </div>

          <span style={{ fontSize: 13, fontWeight: 600, color: '#64748b' }}>
            {filteredItems.length} products listed
          </span>
        </div>

        <div className="wh-table-wrap">
          <table className="wh-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Product ID</th>
                <th>Total Stock</th>
                <th>Reserved Stock</th>
                <th>Available Stock</th>
                <th>Stock Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.map((item) => {
                const IconComponent = ICON_MAP[item.icon] || Package;
                const stockStatus = getStockStatus(item);

                return (
                  <tr key={item.id}>
                    <td>
                      <div className="wh-prod-cell">
                        <div className={`wh-prod-thumb ${item.accent}`}>
                          <IconComponent size={18} />
                        </div>
                        <div>
                          <div style={{ fontWeight: 700 }}>{item.name}</div>
                          <div style={{ fontSize: 12, color: '#64748b' }}>
                            {item.category} · {item.zone}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <strong>{item.id}</strong>
                    </td>
                    <td>{item.totalStock}</td>
                    <td>{item.reservedStock}</td>
                    <td>
                      <strong>{item.availableStock}</strong>
                    </td>
                    <td>
                      <span className={`wh-badge ${stockStatus.tone}`}>
                        {stockStatus.label}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          type="button"
                          className="wh-btn wh-btn-outline wh-btn-sm"
                          onClick={() => setSelectedProductId(item.id)}
                        >
                          <Eye size={14} />
                          <span>Details</span>
                        </button>
                        <button
                          type="button"
                          className="wh-btn wh-btn-primary wh-btn-sm"
                          onClick={() => onRestockProduct(item.id, 25)}
                          title="Simulate receiving +25 units"
                        >
                          <Plus size={14} />
                          <span>+25</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {selectedItem && (
        <div
          className="wh-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedProductId(null);
          }}
          role="dialog"
          aria-modal="true"
          aria-label={`Product ${selectedItem.name} details`}
        >
          <div className="wh-modal">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 16,
              }}
            >
              <div>
                <span style={{ fontSize: 11, fontWeight: 700, color: '#0891b2', textTransform: 'uppercase' }}>
                  {selectedItem.id} • {selectedItem.category}
                </span>
                <h2 style={{ fontSize: 20, fontWeight: 800 }}>
                  {selectedItem.name}
                </h2>
              </div>
              <button
                type="button"
                className="wh-icon-btn"
                onClick={() => setSelectedProductId(null)}
                aria-label="Close product modal"
              >
                <X size={18} />
              </button>
            </div>

            <div className="wh-grid-2" style={{ marginBottom: 16 }}>
              <div className="wh-card" style={{ padding: 14, background: '#f8fafc' }}>
                <div className="wh-stat-label">Storage Zone &amp; Rack</div>
                <div className="wh-stat-val" style={{ marginTop: 4 }}>
                  {selectedItem.zone}
                </div>
              </div>
              <div className="wh-card" style={{ padding: 14, background: '#f8fafc' }}>
                <div className="wh-stat-label">Unit Valuation / Reorder Point</div>
                <div className="wh-stat-val" style={{ marginTop: 4 }}>
                  {selectedItem.unitPrice} · Min {selectedItem.reorderPoint} units
                </div>
              </div>
            </div>

            <div className="wh-amr-stats" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: 18 }}>
              <div>
                <div className="wh-stat-label">Total Stock</div>
                <div className="wh-stat-val">{selectedItem.totalStock} units</div>
              </div>
              <div>
                <div className="wh-stat-label">Reserved</div>
                <div className="wh-stat-val">{selectedItem.reservedStock} units</div>
              </div>
              <div>
                <div className="wh-stat-label">Available</div>
                <div className="wh-stat-val">{selectedItem.availableStock} units</div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                type="button"
                className="wh-btn wh-btn-outline"
                onClick={() => setSelectedProductId(null)}
              >
                Close
              </button>
              <button
                type="button"
                className="wh-btn wh-btn-primary"
                onClick={() => onRestockProduct(selectedItem.id, 50)}
              >
                <Plus size={15} />
                <span>Simulate Replenish (+50 Units)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
