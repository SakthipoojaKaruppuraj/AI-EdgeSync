import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Layers,
  Lock,
} from 'lucide-react';

// Reference date matching project environment (2026-12-29)
const REFERENCE_DATE = new Date('2026-12-29T00:00:00');

function classifyBatch(batch, earliestValidId, warningDays) {
  const expiry = new Date(`${batch.expiryDate}T00:00:00`);
  const diffDays = Math.ceil((expiry - REFERENCE_DATE) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return {
      status: 'Expired',
      tone: 'red',
      rowClass: 'wh-fefo-row-expired',
      daysLabel: `${Math.abs(diffDays)}d overdue`,
      priorityRank: 99,
    };
  }
  if (batch.availableQuantity === 0) {
    return {
      status: 'Fully Reserved',
      tone: 'slate',
      rowClass: 'wh-fefo-row-reserved',
      daysLabel: `${diffDays}d left`,
      priorityRank: 50,
    };
  }
  if (batch.batchId === earliestValidId) {
    return {
      status: 'Earliest Expiring (Active FEFO)',
      tone: 'blue',
      rowClass: 'wh-fefo-row-earliest',
      daysLabel: `${diffDays}d left`,
      priorityRank: 1,
    };
  }
  if (diffDays <= warningDays) {
    return {
      status: 'Expiring Soon',
      tone: 'orange',
      rowClass: 'wh-fefo-row-soon',
      daysLabel: `${diffDays}d left`,
      priorityRank: 2,
    };
  }
  return {
    status: 'Active',
    tone: 'green',
    rowClass: '',
    daysLabel: `${diffDays}d left`,
    priorityRank: 3,
  };
}

export default function FefoBatchView({
  batches,
  expiryWarningDays = 30,
  globalSearch,
}) {
  const [filterTab, setFilterTab] = useState('All');
  const [selectedProductForSim, setSelectedProductForSim] = useState('SKU-1091');
  const [simOrderQty, setSimOrderQty] = useState(95);

  const sortedBatches = useMemo(() => {
    return [...batches].sort(
      (a, b) => new Date(a.expiryDate) - new Date(b.expiryDate)
    );
  }, [batches]);

  const earliestValidBatch = useMemo(() => {
    return sortedBatches.find((b) => {
      const expiry = new Date(`${b.expiryDate}T00:00:00`);
      return expiry >= REFERENCE_DATE && b.availableQuantity > 0;
    });
  }, [sortedBatches]);

  const enrichedBatches = useMemo(() => {
    return sortedBatches.map((batch) => ({
      ...batch,
      meta: classifyBatch(
        batch,
        earliestValidBatch?.batchId,
        expiryWarningDays
      ),
    }));
  }, [sortedBatches, earliestValidBatch, expiryWarningDays]);

  const visibleBatches = useMemo(() => {
    const query = globalSearch.trim().toLowerCase();
    return enrichedBatches.filter((b) => {
      if (filterTab === 'Expiring Soon' && b.meta.status !== 'Expiring Soon' && !b.meta.status.startsWith('Earliest')) {
        return false;
      }
      if (filterTab === 'Expired' && b.meta.status !== 'Expired') {
        return false;
      }
      if (filterTab === 'Fully Reserved' && b.meta.status !== 'Fully Reserved') {
        return false;
      }
      if (!query) return true;
      return (
        b.batchId.toLowerCase().includes(query) ||
        b.batchCode.toLowerCase().includes(query) ||
        b.product.toLowerCase().includes(query)
      );
    });
  }, [enrichedBatches, filterTab, globalSearch]);

  // Multi-batch products for interactive FEFO allocation visualization
  const multiBatchProducts = useMemo(() => {
    const map = new Map();
    enrichedBatches.forEach((b) => {
      if (!map.has(b.productId)) {
        map.set(b.productId, b.product);
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [enrichedBatches]);

  const allocationPlan = useMemo(() => {
    let remaining = Math.max(0, Number(simOrderQty) || 0);
    const productBatches = enrichedBatches.filter(
      (b) => b.productId === selectedProductForSim
    );

    const steps = [];
    for (const batch of productBatches) {
      if (batch.meta.status === 'Expired') {
        steps.push({
          ...batch,
          allocated: 0,
          reason: 'Skipped (Expired)',
        });
      } else if (batch.availableQuantity === 0) {
        steps.push({
          ...batch,
          allocated: 0,
          reason: 'Skipped (Fully Reserved)',
        });
      } else if (remaining <= 0) {
        steps.push({
          ...batch,
          allocated: 0,
          reason: 'Not needed',
        });
      } else {
        const take = Math.min(batch.availableQuantity, remaining);
        remaining -= take;
        steps.push({
          ...batch,
          allocated: take,
          reason:
            take === batch.availableQuantity
              ? 'Exhausted in FEFO priority'
              : 'Partial draw (Order satisfied)',
        });
      }
    }

    const totalAllocated = steps.reduce((s, x) => s + x.allocated, 0);
    return { steps, totalAllocated, shortfall: remaining };
  }, [enrichedBatches, selectedProductForSim, simOrderQty]);

  const expiredCount = enrichedBatches.filter((b) => b.meta.status === 'Expired').length;
  const soonCount = enrichedBatches.filter(
    (b) => b.meta.status === 'Expiring Soon' || b.meta.status.startsWith('Earliest')
  ).length;
  const reservedCount = enrichedBatches.filter((b) => b.meta.status === 'Fully Reserved').length;

  return (
    <>
      <div className="wh-kpi-grid">
        <div className="wh-kpi-card">
          <div>
            <div className="wh-kpi-label">Earliest Valid Batch</div>
            <div className="wh-kpi-value" style={{ fontSize: 20 }}>
              {earliestValidBatch ? earliestValidBatch.batchCode : 'None'}
            </div>
            <div className="wh-kpi-meta">
              {earliestValidBatch
                ? `Expires ${earliestValidBatch.expiryDate}`
                : 'No active batches'}
            </div>
          </div>
          <div className="wh-kpi-icon blue">
            <CalendarClock size={20} />
          </div>
        </div>

        <div className="wh-kpi-card">
          <div>
            <div className="wh-kpi-label">Expiring Within {expiryWarningDays}d</div>
            <div className="wh-kpi-value">{soonCount}</div>
            <div className="wh-kpi-meta">Prioritized for immediate dispatch</div>
          </div>
          <div className="wh-kpi-icon orange">
            <Clock size={20} />
          </div>
        </div>

        <div className="wh-kpi-card">
          <div>
            <div className="wh-kpi-label">Expired Batches</div>
            <div className="wh-kpi-value">{expiredCount}</div>
            <div className="wh-kpi-meta">Quarantined from pick routing</div>
          </div>
          <div className="wh-kpi-icon red">
            <AlertCircle size={20} />
          </div>
        </div>

        <div className="wh-kpi-card">
          <div>
            <div className="wh-kpi-label">Fully Reserved</div>
            <div className="wh-kpi-value">{reservedCount}</div>
            <div className="wh-kpi-meta">0 units available for new orders</div>
          </div>
          <div className="wh-kpi-icon slate">
            <Lock size={20} />
          </div>
        </div>
      </div>

      <div className="wh-card">
        <div className="wh-toolbar">
          <div className="wh-toolbar-filters">
            {['All', 'Expiring Soon', 'Expired', 'Fully Reserved'].map((tab) => (
              <button
                key={tab}
                type="button"
                className={`wh-btn wh-btn-sm ${
                  filterTab === tab ? 'wh-btn-primary' : 'wh-btn-outline'
                }`}
                onClick={() => setFilterTab(tab)}
              >
                {tab}
              </button>
            ))}
          </div>
          <span className="wh-badge blue">
            Sorted: Ascending Expiry Date (FEFO Order)
          </span>
        </div>

        <div className="wh-table-wrap">
          <table className="wh-table">
            <thead>
              <tr>
                <th>Batch ID</th>
                <th>Batch Code</th>
                <th>Product</th>
                <th>Quantity</th>
                <th>Reserved</th>
                <th>Available</th>
                <th>Mfg Date</th>
                <th>Expiry Date</th>
                <th>Batch Status</th>
              </tr>
            </thead>
            <tbody>
              {visibleBatches.map((batch) => (
                <tr key={batch.batchId} className={batch.meta.rowClass}>
                  <td>
                    <strong>{batch.batchId}</strong>
                  </td>
                  <td>
                    <code>{batch.batchCode}</code>
                  </td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{batch.product}</div>
                    <div style={{ fontSize: 11.5, color: '#64748b' }}>
                      Rack {batch.rack}
                    </div>
                  </td>
                  <td>{batch.quantity}</td>
                  <td>{batch.reservedQuantity}</td>
                  <td>
                    <strong>{batch.availableQuantity}</strong>
                  </td>
                  <td>{batch.manufacturingDate}</td>
                  <td>
                    <div style={{ fontWeight: 700 }}>{batch.expiryDate}</div>
                    <div style={{ fontSize: 11.5, color: '#64748b' }}>
                      {batch.meta.daysLabel}
                    </div>
                  </td>
                  <td>
                    <span className={`wh-badge ${batch.meta.tone}`}>
                      {batch.meta.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="wh-card">
        <div className="wh-card-header">
          <div>
            <h3 className="wh-card-title">
              FEFO Multi-Batch Order Allocation Visualizer
            </h3>
            <p className="wh-card-subtitle">
              Simulate how an incoming order quantity is automatically split across
              valid batches in ascending expiry order.
            </p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            <select
              className="wh-select"
              value={selectedProductForSim}
              onChange={(e) => setSelectedProductForSim(e.target.value)}
              aria-label="Select product for FEFO allocation simulation"
            >
              {multiBatchProducts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.id})
                </option>
              ))}
            </select>

            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600 }}>
              Order Qty:
              <input
                type="number"
                min={1}
                max={300}
                className="wh-input"
                style={{ width: 88 }}
                value={simOrderQty}
                onChange={(e) => setSimOrderQty(Number(e.target.value))}
              />
            </label>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 12,
            marginBottom: 14,
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          <span className="wh-badge green">
            <CheckCircle2 size={13} />
            <span>Allocated: {allocationPlan.totalAllocated} units</span>
          </span>
          {allocationPlan.shortfall > 0 && (
            <span className="wh-badge red">
              <AlertCircle size={13} />
              <span>Shortfall: {allocationPlan.shortfall} units</span>
            </span>
          )}
        </div>

        <div className="wh-fefo-alloc-bars">
          {allocationPlan.steps.map((step) => {
            const pct =
              step.quantity > 0
                ? Math.round((step.allocated / step.quantity) * 100)
                : 0;
            return (
              <div key={step.batchId} className="wh-fefo-alloc-card">
                <div style={{ minWidth: 220 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Layers size={15} color="#2563eb" />
                    <strong>{step.batchCode}</strong>
                    <span className={`wh-badge ${step.meta.tone}`}>
                      {step.meta.status}
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                    Expiry: <strong>{step.expiryDate}</strong> · Available:{' '}
                    {step.availableQuantity} / {step.quantity} units
                  </div>
                </div>

                <div style={{ flex: 1, minWidth: 200 }}>
                  <div className="wh-progress-head" style={{ marginBottom: 4 }}>
                    <span>{step.reason}</span>
                    <strong>Drawn: {step.allocated} units</strong>
                  </div>
                  <div className="wh-progress-track">
                    <div
                      className={`wh-progress-fill ${
                        step.allocated > 0 ? 'blue' : 'orange'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
