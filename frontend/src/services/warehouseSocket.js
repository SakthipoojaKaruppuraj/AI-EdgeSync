import { useEffect, useRef, useState } from 'react';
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
  const handlersRef = useRef({
    onOrderUpdated,
    onAmrAssigned,
    onPickingTaskUpdated,
    onAmrMovement,
    onAmrNegotiation,
  });

  useEffect(() => {
    handlersRef.current = {
      onOrderUpdated,
      onAmrAssigned,
      onPickingTaskUpdated,
      onAmrMovement,
      onAmrNegotiation,
    };
  }, [
    onOrderUpdated,
    onAmrAssigned,
    onPickingTaskUpdated,
    onAmrMovement,
    onAmrNegotiation,
  ]);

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

    socket.on(SOCKET_EVENTS.orderUpdated, (payload) => {
      handlersRef.current.onOrderUpdated?.(payload);
    });

    socket.on(SOCKET_EVENTS.amrAssigned, (payload) => {
      handlersRef.current.onAmrAssigned?.(payload);
    });

    socket.on(SOCKET_EVENTS.pickingTaskUpdated, (payload) => {
      handlersRef.current.onPickingTaskUpdated?.(payload);
    });

    socket.on(SOCKET_EVENTS.amrMovement, (payload) => {
      handlersRef.current.onAmrMovement?.(payload);
    });

    socket.on(SOCKET_EVENTS.amrNegotiation, (payload) => {
      handlersRef.current.onAmrNegotiation?.(payload);
    });

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, []);

  return { connectionState };
}
