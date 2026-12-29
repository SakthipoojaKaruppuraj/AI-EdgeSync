import {
  Ban,
  Bot,
  Box,
  Check,
  CheckCircle2,
  ClipboardCheck,
  PackageCheck,
  PackageOpen,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import {
  CUSTOMER_TRACKING_STAGES,
  deriveOrderProgress,
} from '../utils/orderProgress';
import { formatOrderTimestamp } from '../utils/formatters';

const STAGE_ICONS = {
  'Order Placed': ClipboardCheck,
  'Inventory Reserved': ShieldCheck,
  'AMR Assigned': Bot,
  'Picking In Progress': PackageOpen,
  'Picking Completed': PackageCheck,
  Packing: Box,
  Dispatched: Truck,
  Completed: CheckCircle2,
};

export default function OrderStatusTracker({ order }) {
  const { isCancelled, activeIndex, stageDetails } =
    deriveOrderProgress(order);

  if (isCancelled) {
    return (
      <div className="cancelled-order-banner" role="status">
        <div className="cancelled-icon-box">
          <Ban size={22} />
        </div>
        <div>
          <h4>Order Cancelled</h4>
          <p>
            This order was cancelled on{' '}
            {formatOrderTimestamp(order.updatedAt || order.createdAt)}. Any
            reserved inventory batches were released back to warehouse stock.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="tracker-wrapper">
      <div
        className="customer-stepper-grid"
        role="list"
        aria-label="Live order fulfillment progress"
      >
        {CUSTOMER_TRACKING_STAGES.map((stage, idx) => {
          const IconComponent = STAGE_ICONS[stage.key] || CheckCircle2;
          const isCompleted =
            idx < activeIndex || (activeIndex === 7 && idx === 7);
          const isCurrent = idx === activeIndex && activeIndex < 7;
          const stateClass = isCompleted
            ? 'is-completed'
            : isCurrent
              ? 'is-current'
              : 'is-upcoming';

          return (
            <div
              key={stage.key}
              className={`customer-step-card ${stateClass}`}
              role="listitem"
              aria-current={isCurrent ? 'step' : undefined}
            >
              <div className="customer-step-top">
                <div className="stepper-node">
                  {isCompleted ? (
                    <Check size={16} strokeWidth={2.6} />
                  ) : (
                    <IconComponent size={16} />
                  )}
                </div>
                <span className="step-status-pill">
                  {isCompleted
                    ? 'Completed'
                    : isCurrent
                      ? 'Current'
                      : 'Pending'}
                </span>
              </div>

              <div className="customer-step-body">
                <div className="stepper-label">
                  {String(idx + 1).padStart(2, '0')}. {stage.label}
                </div>
                <div className="stepper-agent">
                  {stageDetails[stage.key] || stage.description}
                </div>
                <p className="stepper-desc">{stage.description}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
