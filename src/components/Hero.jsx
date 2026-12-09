'use client';
import { motion } from 'framer-motion';

export default function Hero({ title, subtitle, image }) {
  return (
    <section className="max-w-6xl mx-auto px-5 pt-8">
      <div className="relative border border-gold/70 grid md:grid-cols-2 items-center overflow-hidden bg-white">
        <svg className="absolute -left-24 -top-24 w-[420px] h-[420px] text-gold/40 pointer-events-none" viewBox="0 0 200 200" fill="none" stroke="currentColor" strokeWidth=".5" aria-hidden>
          {[92, 86, 80, 74].map((r, k) => (
            <motion.circle key={r} cx="100" cy="100" r={r} initial={{ pathLength: 0, rotate: 0 }} animate={{ pathLength: 1, rotate: k % 2 ? -8 : 8 }} transition={{ duration: 2.4 + k * 0.4, ease: 'easeOut' }} style={{ originX: '100px', originY: '100px' }} />
          ))}
        </svg>
        <div className="relative px-8 md:px-14 py-16 md:py-24 text-center md:text-left">
          <motion.h1 className="text-5xl md:text-7xl leading-[1.02] tracking-tight" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.2 }}>{title}</motion.h1>
          <motion.p className="font-script text-4xl text-gold mt-3" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1, delay: 0.8 }}>todas tienen un lugar aquí</motion.p>
          <motion.p className="mt-6 max-w-md mx-auto md:mx-0 text-ink/70 leading-relaxed" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1, delay: 1 }}>{subtitle}</motion.p>
          <motion.div className="mt-9" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1, delay: 1.2 }}>
            <a href="#coleccion" className="btn">Ver la colección</a>
          </motion.div>
        </div>
        {image && (
          <motion.div className="relative h-80 md:h-full min-h-[420px] md:min-h-[560px]" initial={{ opacity: 0, scale: 1.04 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1.4, delay: 0.3 }}>
            <img src={image} alt="Bolsa GJ Joli" className="absolute inset-0 w-full h-full object-cover" fetchPriority="high" />
          </motion.div>
        )}
      </div>
    </section>
  );
}
