
import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';

const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL || 'http://localhost:5001';

export const WAREHOUSE_STAGES = [
  'Order Placed',
  'Inventory Reserved',
  'Picking',
  'Packing',
  'Dispatched',
  'Delivered',
];

export const SOCKET_EVENTS = {
  orderUpdated: 'orderUpdated',
  amrAssigned: 'amrAssigned',
  pickingTaskUpdated: 'pickingTaskUpdated',
  amrMovement: 'amrMovement',
  amrNegotiation: 'amrNegotiation',
};

export function getStageIndex(status) {
  const index = WAREHOUSE_STAGES.indexOf(status);
  return index === -1 ? 0 : index;
}

export function useWarehouseSocket({
  onOrderUpdated,
  onAmrAssigned,
  onPickingTaskUpdated,
  onAmrMovement,
  onAmrNegotiation,
} = {}) {
  const [connectionState, setConnectionState] = useState('connecting');

  useEffect(() => {
    const socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      timeout: 10000,
    });

    const handleConnect = () => {
      setConnectionState('connected');
    };

    const handleDisconnect = () => {
      setConnectionState('disconnected');
    };

    const handleConnectError = () => {
      setConnectionState('disconnected');
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);

    if (onOrderUpdated) {
      socket.on(SOCKET_EVENTS.orderUpdated, onOrderUpdated);
    }

    if (onAmrAssigned) {
      socket.on(SOCKET_EVENTS.amrAssigned, onAmrAssigned);
    }

    if (onPickingTaskUpdated) {
      socket.on(SOCKET_EVENTS.pickingTaskUpdated, onPickingTaskUpdated);
    }

    if (onAmrMovement) {
      socket.on(SOCKET_EVENTS.amrMovement, onAmrMovement);
    }

    if (onAmrNegotiation) {
      socket.on(SOCKET_EVENTS.amrNegotiation, onAmrNegotiation);
    }

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [
    onOrderUpdated,
    onAmrAssigned,
    onPickingTaskUpdated,
    onAmrMovement,
    onAmrNegotiation,
  ]);

  return { connectionState };
}
