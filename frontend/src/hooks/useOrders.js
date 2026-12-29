import { useCallback, useEffect, useState } from 'react';

const ORDERS_STORAGE_KEY = 'ai_edgesync_orders_v1';

function loadInitialOrders() {
  try {
    const raw = localStorage.getItem(ORDERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function useOrders() {
  const [orders, setOrders] = useState(loadInitialOrders);

  useEffect(() => {
    try {
      localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
    } catch {
      // Ignore storage errors
    }
  }, [orders]);

  const addOrder = useCallback((orderRecord) => {
    setOrders((prev) => [orderRecord, ...prev]);
  }, []);

  const updateOrderStatus = useCallback((orderId, nextStage) => {
    setOrders((prev) =>
      prev.map((order) =>
        order.orderId === orderId
          ? {
              ...order,
              status: nextStage,
              updatedAt: new Date().toISOString(),
            }
          : order
      )
    );
  }, []);

  return {
    orders,
    addOrder,
    updateOrderStatus,
  };
}
