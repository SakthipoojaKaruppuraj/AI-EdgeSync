import { formatOrderTimestamp } from './formatters';

export const CUSTOMER_TRACKING_STAGES = [
  {
    key: 'Order Placed',
    label: 'Order Placed',
    description: 'Order received and confirmed in PostgreSQL.',
  },
  {
    key: 'Inventory Reserved',
    label: 'Inventory Reserved',
    description: 'FEFO batch stock reserved for your order items.',
  },
  {
    key: 'AMR Assigned',
    label: 'AMR Assigned',
    description: 'Autonomous mobile robot assigned via task negotiation.',
  },
  {
    key: 'Picking In Progress',
    label: 'Picking In Progress',
    description: 'Assigned AMR picking items from warehouse shelves.',
  },
  {
    key: 'Picking Completed',
    label: 'Picking Completed',
    description: 'Items picked and inventory finalized.',
  },
  {
    key: 'Packing',
    label: 'Packing',
    description: 'Order is being packed at the fulfillment station.',
  },
  {
    key: 'Dispatched',
    label: 'Dispatched',
    description: 'Order packed and dispatched from warehouse.',
  },
  {
    key: 'Completed',
    label: 'Completed',
    description: 'Delivery completed to customer address.',
  },
];

/**
 * Derive exact progress stage index (0..7) strictly from backend order,
 * FEFO reservation, and picking task/AMR data. Never fabricates progress.
 */
export function deriveOrderProgress(order) {
  if (!order) {
    return {
      isCancelled: false,
      activeIndex: 0,
      currentStageLabel: 'Order Placed',
      stageDetails: {},
    };
  }

  if (order.status === 'Cancelled') {
    return {
      isCancelled: true,
      activeIndex: -1,
      currentStageLabel: 'Cancelled',
      stageDetails: {},
    };
  }

  const taskStatus = order.pickingTask?.status || '';
  const assignedRobot = order.pickingTask?.assignedRobot || '';
  const hasReserved = Boolean(order.hasReservedInventory);

  const stageDetails = {
    'Order Placed': order.createdAt
      ? `Placed ${formatOrderTimestamp(order.createdAt)}`
      : 'Order recorded',
    'Inventory Reserved': hasReserved
      ? 'FEFO batches reserved'
      : 'Pending reservation',
    'AMR Assigned': assignedRobot
      ? `Robot: ${assignedRobot}`
      : 'Awaiting AMR assignment',
    'Picking In Progress':
      taskStatus === 'In Progress' && assignedRobot
        ? `${assignedRobot} picking now`
        : taskStatus === 'Completed' ||
            [
              'Picking Completed',
              'Packing',
              'Dispatched',
              'Completed',
              'Delivered',
            ].includes(order.status)
          ? 'Picking finished'
          : 'Waiting for AMR arrival',
    'Picking Completed': [
      'Picking Completed',
      'Packing',
      'Dispatched',
      'Completed',
      'Delivered',
    ].includes(order.status)
      ? 'Inventory deducted'
      : 'Pending completion',
    Packing: order.packingStartedAt
      ? `Started ${formatOrderTimestamp(order.packingStartedAt)}`
      : 'Pending packing',
    Dispatched: order.dispatchedAt
      ? `Dispatched ${formatOrderTimestamp(order.dispatchedAt)}`
      : 'Pending dispatch',
    Completed: ['Completed', 'Delivered'].includes(order.status)
      ? 'Delivered'
      : 'Pending delivery confirmation',
  };

  if (order.status === 'Completed' || order.status === 'Delivered') {
    return {
      isCancelled: false,
      activeIndex: 7,
      currentStageLabel: 'Completed',
      stageDetails,
    };
  }
  if (order.status === 'Dispatched') {
    return {
      isCancelled: false,
      activeIndex: 6,
      currentStageLabel: 'Dispatched',
      stageDetails,
    };
  }
  if (order.status === 'Packing') {
    return {
      isCancelled: false,
      activeIndex: 5,
      currentStageLabel: 'Packing',
      stageDetails,
    };
  }
  if (order.status === 'Picking Completed') {
    return {
      isCancelled: false,
      activeIndex: 4,
      currentStageLabel: 'Picking Completed',
      stageDetails,
    };
  }

  if (taskStatus === 'In Progress') {
    return {
      isCancelled: false,
      activeIndex: 3,
      currentStageLabel: 'Picking In Progress',
      stageDetails,
    };
  }

  if (assignedRobot && taskStatus === 'Assigned') {
    return {
      isCancelled: false,
      activeIndex: 2,
      currentStageLabel: 'AMR Assigned',
      stageDetails,
    };
  }

  if (hasReserved) {
    return {
      isCancelled: false,
      activeIndex: 1,
      currentStageLabel: 'Inventory Reserved',
      stageDetails,
    };
  }

  return {
    isCancelled: false,
    activeIndex: 0,
    currentStageLabel: 'Order Placed',
    stageDetails,
  };
}
