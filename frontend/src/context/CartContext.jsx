import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const CartContext = createContext(null);
const STORAGE_KEY = 'infoodsys_cart_v1';

function loadCart() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    return [];
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(loadCart);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch (error) {
      // Storage may be unavailable (private mode); cart still works in memory.
    }
  }, [items]);

  const addItem = useCallback((food, quantity = 1) => {
    if (food?.price === null || food?.price === undefined || Number(food.price) <= 0) {
      return;
    }
    setItems((current) => {
      const existing = current.find((item) => item.id === food.id);
      if (existing) {
        return current.map((item) =>
          item.id === food.id
            ? { ...item, quantity: Math.min(99, item.quantity + quantity) }
            : item
        );
      }
      return [
        ...current,
        {
          id: food.id,
          name: food.name,
          price: Number(food.price),
          image: food.image,
          category: food.category,
          restaurant_id: food.restaurant_id,
          restaurant_name: food.restaurant_name,
          quantity,
        },
      ];
    });
  }, []);

  const setQuantity = useCallback((id, quantity) => {
    setItems((current) => {
      if (quantity <= 0) {
        return current.filter((item) => item.id !== id);
      }
      return current.map((item) =>
        item.id === id ? { ...item, quantity: Math.min(99, quantity) } : item
      );
    });
  }, []);

  const removeItem = useCallback((id) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const clearCart = useCallback(() => setItems([]), []);

  const value = useMemo(() => {
    const count = items.reduce((sum, item) => sum + item.quantity, 0);
    const subtotal = items.reduce((sum, item) => sum + item.quantity * Number(item.price), 0);
    const quantityOf = (id) => items.find((item) => item.id === id)?.quantity || 0;
    return {
      items,
      count,
      subtotal,
      quantityOf,
      addItem,
      setQuantity,
      removeItem,
      clearCart,
      drawerOpen,
      openDrawer: () => setDrawerOpen(true),
      closeDrawer: () => setDrawerOpen(false),
    };
  }, [items, addItem, setQuantity, removeItem, clearCart, drawerOpen]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used inside CartProvider');
  return context;
}
