'use client';
import { createContext, useContext } from 'react';
export const AdminCtx = createContext(null);
export const useAdmin = () => useContext(AdminCtx);

/** Rango de fechas para reportes. */
export const inRange = (iso, range) => {
  if (range === 'all') return true;
  const d = new Date(iso), n = new Date();
  if (range === 'month') return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth();
  if (range === '30') return n - d <= 30 * 864e5;
  return true;
};
