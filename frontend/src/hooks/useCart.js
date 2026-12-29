import { useCallback, useEffect, useMemo, useState } from 'react';

const CART_STORAGE_KEY = 'ai_edgesync_cart_v1';

function loadInitialCart() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function useCart() {
  const [items, setItems] = useState(loadInitialCart);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
  }, [items]);

  const addItem = useCallback((product, quantity = 1) => {
    if (!product || !product.id) return;
    const safeQty = Math.max(1, Number(quantity) || 1);

    setItems((prev) => {
      const existingIndex = prev.findIndex((item) => item.id === product.id);
      if (existingIndex >= 0) {
        return prev.map((item, idx) =>
          idx === existingIndex
            ? { ...item, quantity: item.quantity + safeQty }
            : item
        );
      }
      return [
        ...prev,
        {
          id: product.id,
          external_id: product.external_id || null,
          title: product.title,
          vendor: product.vendor || 'Unknown',
          category: product.category || 'Uncategorized',
          price: Number(product.price) || 0,
          currency: product.currency || 'INR',
          image_url: product.image_url || null,
          quantity: safeQty,
        },
      ];
    });
  }, []);

  const updateQuantity = useCallback((productId, nextQuantity) => {
    const qty = Number(nextQuantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      setItems((prev) => prev.filter((item) => item.id !== productId));
      return;
    }
    setItems((prev) =>
      prev.map((item) =>
        item.id === productId ? { ...item, quantity: Math.floor(qty) } : item
      )
    );
  }, []);

  const removeItem = useCallback((productId) => {
    setItems((prev) => prev.filter((item) => item.id !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const itemCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  const subtotal = useMemo(
    () =>
      items.reduce(
        (sum, item) => sum + (Number(item.price) || 0) * item.quantity,
        0
      ),
    [items]
  );

  const currency = items[0]?.currency || 'INR';

  return {
    items,
    itemCount,
    subtotal,
    currency,
    addItem,
    updateQuantity,
    removeItem,
    clearCart,
  };
}
