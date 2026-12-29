import {
  Box,
  Check,
  CheckCircle2,
  ClipboardCheck,
  PackageOpen,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { getStageIndex, WAREHOUSE_STAGES } from '../services/warehouseSocket';

const STAGE_ICONS = {
  'Order Placed': ClipboardCheck,
  'Inventory Reserved': ShieldCheck,
  Picking: PackageOpen,
  Packing: Box,
  Dispatched: Truck,
  Delivered: CheckCircle2,
};

export default function OrderStatusTracker({
  currentStatus,
  isPreview = false,
  onPreviewStageChange,
}) {
  const activeIndex = getStageIndex(currentStatus);

  return (
    <div className="tracker-wrapper">
      <div
        className="warehouse-stepper"
        role="list"
        aria-label="Warehouse fulfillment status stages"
      >
        {WAREHOUSE_STAGES.map((stage, idx) => {
          const IconComponent = STAGE_ICONS[stage.key] || CheckCircle2;
          const isCompleted = idx < activeIndex;
          const isCurrent = idx === activeIndex;
          const stateClass = isCompleted
            ? 'is-completed'
            : isCurrent
              ? 'is-current'
              : 'is-upcoming';

          return (
            <div
              key={stage.key}
              className={`stepper-stage ${stateClass}`}
              role="listitem"
              aria-current={isCurrent ? 'step' : undefined}
            >
              <div className="stepper-node-row">
                <div className="stepper-node">
                  {isCompleted ? (
                    <Check size={16} strokeWidth={2.6} />
                  ) : (
                    <IconComponent size={16} />
                  )}
                </div>
                {idx < WAREHOUSE_STAGES.length - 1 && (
                  <div
                    className={`stepper-connector ${
                      idx < activeIndex ? 'is-filled' : ''
                    }`}
                  />
                )}
              </div>

              <div className="stepper-copy">
                <div className="stepper-label">{stage.label}</div>
                <div className="stepper-agent">{stage.agentRole}</div>
                <p className="stepper-desc">{stage.description}</p>
              </div>
            </div>
          );
        })}
      </div>

      {isPreview && typeof onPreviewStageChange === 'function' && (
        <div className="stage-preview-bar">
          <span className="stage-preview-label">
            UI Stage Preview (Socket.IO simulation):
          </span>
          <div className="stage-preview-buttons">
            {WAREHOUSE_STAGES.map((stage) => (
              <button
                key={stage.key}
                type="button"
                className={`stage-chip-btn ${
                  stage.key === currentStatus ? 'is-active' : ''
                }`}
                onClick={() => onPreviewStageChange(stage.key)}
              >
                {stage.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
