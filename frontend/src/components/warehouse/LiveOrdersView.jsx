import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Bot,
  Eye,
  MapPin,
  Phone,
  Search,
  User,
  X,
} from 'lucide-react';

const ORDER_STATUSES = [
  'All',
  'Order Placed',
  'Pending',
  'Picking',
  'Packing',
  'Dispatched',
  'Completed',
  'Cancelled',
];

function getOrderBadgeTone(status) {
  switch (status) {
    case 'Order Placed':
      return 'slate';
    case 'Pending':
      return 'orange';
    case 'Picking':
      return 'blue';
    case 'Packing':
      return 'cyan';
    case 'Dispatched':
      return 'purple';
    case 'Completed':
      return 'green';
    case 'Cancelled':
      return 'red';
    default:
      return 'slate';
  }
}

export default function LiveOrdersView({
  orders,
  amrs,
  globalSearch,
  onUpdateOrder,
}) {
  const [localSearch, setLocalSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortField, setSortField] = useState('orderDate');
  const [sortDir, setSortDir] = useState('desc');
  const [selectedOrderId, setSelectedOrderId] = useState(null);

  const effectiveQuery = (localSearch || globalSearch).trim().toLowerCase();

  const filteredOrders = useMemo(() => {
    const list = orders.filter((order) => {
      if (statusFilter !== 'All' && order.status !== statusFilter) {
        return false;
      }
      if (!effectiveQuery) return true;
      return (
        order.orderId.toLowerCase().includes(effectiveQuery) ||
        order.customerName.toLowerCase().includes(effectiveQuery) ||
        order.product.toLowerCase().includes(effectiveQuery) ||
        order.assignedAmr.toLowerCase().includes(effectiveQuery)
      );
    });

    return [...list].sort((a, b) => {
      let cmp;
      if (sortField === 'quantity') {
        cmp = a.quantity - b.quantity;
      } else if (sortField === 'orderDate') {
        cmp = new Date(a.orderDate) - new Date(b.orderDate);
      } else {
        cmp = String(a[sortField]).localeCompare(String(b[sortField]));
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [orders, statusFilter, effectiveQuery, sortField, sortDir]);

  const selectedOrder =
    orders.find((o) => o.orderId === selectedOrderId) || null;

  const toggleSort = (field) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  };

  return (
    <>
      <div className="wh-card">
        <div className="wh-toolbar">
          <div className="wh-toolbar-filters">
            <div style={{ position: 'relative' }}>
              <Search
                size={15}
                style={{
                  position: 'absolute',
                  left: 11,
                  top: 11,
                  color: '#64748b',
                }}
              />
              <input
                type="search"
                className="wh-input"
                style={{ paddingLeft: 34, minWidth: 250 }}
                placeholder="Search Order ID, customer, product..."
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                aria-label="Search live orders"
              />
            </div>

            <select
              className="wh-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by order status"
            >
              {ORDER_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s === 'All' ? 'All Statuses' : s}
                </option>
              ))}
            </select>
          </div>

          <div style={{ fontSize: 13, fontWeight: 600, color: '#64748b' }}>
            Showing {filteredOrders.length} of {orders.length} orders
          </div>
        </div>

        <div className="wh-table-wrap">
          <table className="wh-table">
            <thead>
              <tr>
                <th>
                  <button
                    type="button"
                    className="wh-sort-btn"
                    onClick={() => toggleSort('orderId')}
                  >
                    <span>Order ID</span>
                    <ArrowUpDown size={13} />
                  </button>
                </th>
                <th>
                  <button
                    type="button"
                    className="wh-sort-btn"
                    onClick={() => toggleSort('customerName')}
                  >
                    <span>Customer Name</span>
                    <ArrowUpDown size={13} />
                  </button>
                </th>
                <th>Product</th>
                <th>
                  <button
                    type="button"
                    className="wh-sort-btn"
                    onClick={() => toggleSort('quantity')}
                  >
                    <span>Quantity</span>
                    <ArrowUpDown size={13} />
                  </button>
                </th>
                <th>
                  <button
                    type="button"
                    className="wh-sort-btn"
                    onClick={() => toggleSort('orderDate')}
                  >
                    <span>Order Date</span>
                    <ArrowUpDown size={13} />
                  </button>
                </th>
                <th>Order Status</th>
                <th>Assigned AMR</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: 32, color: '#64748b' }}>
                    No orders match your current search or status filter.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => (
                  <tr key={order.orderId}>
                    <td>
                      <strong>{order.orderId}</strong>
                    </td>
                    <td>{order.customerName}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{order.product}</div>
                      <div style={{ fontSize: 11.5, color: '#64748b' }}>
                        {order.productId} · {order.zone}
                      </div>
                    </td>
                    <td>
                      <strong>{order.quantity}</strong> units
                    </td>
                    <td>
                      {new Date(order.orderDate).toLocaleString('en-IN', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </td>
                    <td>
                      <span className={`wh-badge ${getOrderBadgeTone(order.status)}`}>
                        {order.status}
                      </span>
                    </td>
                    <td>
                      {order.assignedAmr !== 'Unassigned' ? (
                        <span className="wh-badge cyan">
                          <Bot size={12} />
                          <span>{order.assignedAmr}</span>
                        </span>
                      ) : (
                        <span style={{ color: '#94a3b8', fontSize: 12.5 }}>
                          Unassigned
                        </span>
                      )}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="wh-btn wh-btn-outline wh-btn-sm"
                        onClick={() => setSelectedOrderId(order.orderId)}
                      >
                        <Eye size={14} />
                        <span>View Order</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedOrder && (
        <div
          className="wh-drawer-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedOrderId(null);
          }}
          role="dialog"
          aria-modal="true"
          aria-label={`Order ${selectedOrder.orderId} details`}
        >
          <aside className="wh-side-panel">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingBottom: 14,
                borderBottom: '1px solid #e2e8f0',
                marginBottom: 18,
              }}
            >
              <div>
                <span style={{ fontSize: 11, fontWeight: 700, color: '#0284c7', textTransform: 'uppercase' }}>
                  Order Inspection
                </span>
                <h2 style={{ fontSize: 20, fontWeight: 800 }}>
                  {selectedOrder.orderId}
                </h2>
              </div>
              <button
                type="button"
                className="wh-icon-btn"
                onClick={() => setSelectedOrderId(null)}
                aria-label="Close order details"
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="wh-card" style={{ padding: 14, background: '#f8fafc' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                  <span className={`wh-badge ${getOrderBadgeTone(selectedOrder.status)}`}>
                    {selectedOrder.status}
                  </span>
                  <strong>{selectedOrder.totalValue}</strong>
                </div>
                <div style={{ fontWeight: 700, fontSize: 15 }}>
                  {selectedOrder.product}
                </div>
                <div style={{ fontSize: 13, color: '#475569', marginTop: 4 }}>
                  Quantity: <strong>{selectedOrder.quantity}</strong> · Batch:{' '}
                  <strong>{selectedOrder.batchCode}</strong> · {selectedOrder.zone}
                </div>
              </div>

              <div className="wh-card" style={{ padding: 14 }}>
                <h4 style={{ fontSize: 13, marginBottom: 10 }}>Customer Shipping Details</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13.5 }}>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <User size={15} color="#64748b" />
                    <span>{selectedOrder.customerName}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <Phone size={15} color="#64748b" />
                    <span>{selectedOrder.customerPhone}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                    <MapPin size={15} color="#64748b" style={{ marginTop: 2 }} />
                    <span>{selectedOrder.deliveryAddress}</span>
                  </div>
                </div>
              </div>

              <div className="wh-card" style={{ padding: 14 }}>
                <h4 style={{ fontSize: 13, marginBottom: 12 }}>
                  Mock Order Controls (Frontend State)
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5, fontWeight: 600 }}>
                    Update Order Status
                    <select
                      className="wh-select"
                      value={selectedOrder.status}
                      onChange={(e) =>
                        onUpdateOrder(selectedOrder.orderId, {
                          status: e.target.value,
                        })
                      }
                    >
                      {ORDER_STATUSES.filter((s) => s !== 'All').map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5, fontWeight: 600 }}>
                    Assign Autonomous Mobile Robot
                    <select
                      className="wh-select"
                      value={selectedOrder.assignedAmr}
                      onChange={(e) =>
                        onUpdateOrder(selectedOrder.orderId, {
                          assignedAmr: e.target.value,
                        })
                      }
                    >
                      <option value="Unassigned">Unassigned</option>
                      {amrs.map((amr) => (
                        <option key={amr.id} value={amr.id}>
                          {amr.id} ({amr.status} • {amr.battery}%)
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
