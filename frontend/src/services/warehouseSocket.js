import { useEffect, useState } from 'react';

/**
 * Canonical 6-stage AI-EdgeSync autonomous warehouse fulfillment pipeline.
 * Matches the backend Socket.IO event contract for real-time order tracking.
 */
export const WAREHOUSE_STAGES = [
  {
    key: 'Order Placed',
    label: 'Order Placed',
    description: 'Order received and queued for agentic fulfillment routing.',
    agentRole: 'EdgeSync Ingress',
  },
  {
    key: 'Inventory Reserved',
    label: 'Inventory Reserved',
    description: 'Stock locked at optimal decentralized warehouse node.',
    agentRole: 'Inventory Agent',
  },
  {
    key: 'Picking',
    label: 'Picking',
    description: 'Autonomous retrieval unit picking items from aisle bin.',
    agentRole: 'AMR Picker Node',
  },
  {
    key: 'Packing',
    label: 'Packing',
    description: 'Automated verification scan and protective packaging.',
    agentRole: 'Pack Station AI',
  },
  {
    key: 'Dispatched',
    label: 'Dispatched',
    description: 'Handed off to carrier with live edge telemetry.',
    agentRole: 'Dispatch Router',
  },
  {
    key: 'Delivered',
    label: 'Delivered',
    description: 'Package confirmed delivered to customer address.',
    agentRole: 'Last-Mile Sync',
  },
];

export const SOCKET_CONTRACT = {
  endpoint: import.meta.env.VITE_SOCKET_URL || 'http://localhost:5001',
  events: {
    subscribeOrder: 'order:subscribe',
    statusUpdated: 'order:status_updated',
    warehouseTelemetry: 'warehouse:telemetry',
  },
};

export function getStageIndex(stageName) {
  const idx = WAREHOUSE_STAGES.findIndex(
    (s) => s.key.toLowerCase() === String(stageName || '').toLowerCase()
  );
  return idx >= 0 ? idx : 0;
}

/**
 * Socket.IO integration-ready hook for live warehouse status updates.
 * Currently remains in standby until backend Socket.IO order rooms are enabled,
 * without opening failing background polling loops.
 */
export function useWarehouseSocket({ onOrderStatusUpdate } = {}) {
  const [connectionState] = useState('standby');

  useEffect(() => {
    // Ready for future Socket.IO client attachment:
    // const socket = io(SOCKET_CONTRACT.endpoint, { transports: ['websocket'] });
    // socket.on(SOCKET_CONTRACT.events.statusUpdated, (payload) => {
    //   onOrderStatusUpdate?.(payload);
    // });
    // return () => socket.disconnect();
    void onOrderStatusUpdate;
  }, [onOrderStatusUpdate]);

  return {
    connectionState,
    endpoint: SOCKET_CONTRACT.endpoint,
    events: SOCKET_CONTRACT.events,
  };
}
