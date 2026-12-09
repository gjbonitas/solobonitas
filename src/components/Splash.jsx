'use client';
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

/** Pantalla de bienvenida: se dibuja el monograma una sola vez por visita. */
export default function Splash() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    try {
      if (sessionStorage.getItem('gj_splash')) return;
      sessionStorage.setItem('gj_splash', '1');
    } catch {}
    setShow(true);
    const t = setTimeout(() => setShow(false), 2300);
    return () => clearTimeout(t);
  }, []);

  return (
    <AnimatePresence>
      {show && (
        <motion.div key="splash" className="fixed inset-0 z-[100] bg-white flex flex-col items-center justify-center" exit={{ opacity: 0 }} transition={{ duration: 0.8 }}>
          <svg width="132" height="132" viewBox="0 0 120 120" fill="none" stroke="#B8924A" strokeWidth="1" aria-hidden>
            <motion.circle cx="60" cy="60" r="56" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.5, ease: 'easeInOut' }} />
            <motion.circle cx="60" cy="60" r="50" strokeOpacity=".5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.7, delay: 0.2, ease: 'easeInOut' }} />
            <motion.text x="60" y="74" textAnchor="middle" fontFamily="Crimson Text, serif" fontSize="44" fill="#B8924A" stroke="none" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9, duration: 0.8 }}>GJ</motion.text>
          </svg>
          <motion.p className="wordmark font-serif text-4xl tracking-[.3em] mt-6 pl-[.3em]" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.1, duration: 0.7 }}>GJ JOLI</motion.p>
          <motion.p className="font-script text-3xl text-gold mt-1" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.5, duration: 0.7 }}>solo para bonitas</motion.p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
