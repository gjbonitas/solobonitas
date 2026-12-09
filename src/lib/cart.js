'use client';
import { createContext, useContext, useEffect, useState } from 'react';
import { finalPrice } from './format';

const Ctx = createContext(null);

export function CartProvider({ children }) {
  const [items, setItems] = useState([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try { setItems(JSON.parse(localStorage.getItem('gj_cart') || '[]')); } catch {}
    setReady(true);
  }, []);
  useEffect(() => {
    if (ready) try { localStorage.setItem('gj_cart', JSON.stringify(items)); } catch {}
  }, [items, ready]);

  const add = (p, qty = 1) =>
    setItems((c) => {
      const max = p.stock;
      const found = c.find((i) => i.id === p.id);
      if (found) return c.map((i) => (i.id === p.id ? { ...i, qty: Math.min(max, i.qty + qty), stock: max } : i));
      return [...c, { id: p.id, slug: p.slug, name: p.name, price: finalPrice(p), image: p.images?.[0] || '', qty: Math.min(max, qty), stock: max }];
    });
  const setQty = (id, qty) =>
    setItems((c) => c.map((i) => (i.id === id ? { ...i, qty: Math.max(1, Math.min(i.stock, qty)) } : i)));
  const remove = (id) => setItems((c) => c.filter((i) => i.id !== id));
  const clear = () => setItems([]);
  const count = items.reduce((n, i) => n + i.qty, 0);
  const subtotal = items.reduce((n, i) => n + i.qty * i.price, 0);

  return <Ctx.Provider value={{ items, add, setQty, remove, clear, count, subtotal, ready }}>{children}</Ctx.Provider>;
}

export const useCart = () => useContext(Ctx);
