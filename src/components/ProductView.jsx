'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useCart } from '@/lib/cart';
import { finalPrice, money } from '@/lib/format';
import Viewer360 from './Viewer360';

export default function ProductView({ p }) {
  const { add } = useCart();
  const [tab, setTab] = useState('fotos');
  const [img, setImg] = useState(0);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const sold = p.stock <= 0;
  const off = Number(p.discount_percent) > 0;
  const tabs = [['fotos', 'Fotos'], p.frames?.length > 1 && ['360', '360°'], p.video_url && ['video', 'Video']].filter(Boolean);

  return (
    <div className="max-w-6xl mx-auto px-5 pt-8 grid md:grid-cols-2 gap-10">
      <div>
        {tab === 'fotos' && (
          <>
            <div className="aspect-square bg-blush overflow-hidden"><img src={p.images?.[img]} alt={p.name} className="w-full h-full object-cover" fetchPriority="high" /></div>
            {p.images?.length > 1 && (
              <div className="mt-3 flex gap-2 overflow-x-auto">
                {p.images.map((src, i) => (
                  <button key={src} onClick={() => setImg(i)} aria-label={`Foto ${i + 1}`} className={`w-16 h-16 shrink-0 border ${i === img ? 'border-gold' : 'border-transparent'}`}>
                    <img src={src} alt="" className="w-full h-full object-cover" loading="lazy" />
                  </button>
                ))}
              </div>
            )}
          </>
        )}
        {tab === '360' && <Viewer360 frames={p.frames} alt={p.name} />}
        {tab === 'video' && <video src={p.video_url} controls playsInline preload="metadata" poster={p.images?.[0]} className="w-full aspect-square object-cover bg-blush" />}
        {tabs.length > 1 && (
          <div className="mt-4 flex gap-2" role="tablist">
            {tabs.map(([k, l]) => (
              <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`btn-sm px-4 py-2 text-[11px] border ${tab === k ? 'bg-ink text-white border-ink' : 'border-nude text-ink hover:border-gold'}`}>{l}</button>
            ))}
          </div>
        )}
      </div>

      <div className="md:pt-6">
        <Link href="/#coleccion" className="text-sm text-rose underline underline-offset-4">Volver a la colección</Link>
        <h1 className="text-4xl md:text-5xl mt-4 leading-tight">{p.name}</h1>
        {p.color && <p className="mt-1 text-sm text-ink/60">{p.color}</p>}
        <p className="mt-5 text-2xl text-rose">
          {off && <span className="line-through text-ink/40 text-lg mr-3">{money(p.price)}</span>}
          {money(finalPrice(p))}
          {off && <span className="ml-3 text-[11px] bg-gold text-white px-2 py-1 align-middle">-{Number(p.discount_percent)}%</span>}
        </p>
        {p.description && <p className="mt-6 leading-relaxed text-ink/75 max-w-prose">{p.description}</p>}
        <p className="mt-6 text-sm text-ink/60">{sold ? 'Agotada por ahora.' : p.stock <= 2 ? `Últimas ${p.stock} piezas.` : 'Disponible.'}</p>

        {!sold && (
          <div className="mt-6 flex items-center gap-4">
            <div className="flex items-center border border-nude">
              <button className="px-3 py-2" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Menos">−</button>
              <span className="w-8 text-center text-sm">{qty}</span>
              <button className="px-3 py-2" onClick={() => setQty((q) => Math.min(p.stock, q + 1))} aria-label="Más">+</button>
            </div>
            <button className="btn flex-1" onClick={() => { add(p, qty); setAdded(true); setTimeout(() => setAdded(false), 2500); }}>Agregar a mi bolsa</button>
          </div>
        )}
        {added && (
          <p className="mt-4 text-sm text-ink">Agregada. <Link href="/carrito" className="text-rose underline underline-offset-4">Ir a pagar</Link></p>
        )}
        <p className="mt-10 text-sm text-ink/55 leading-relaxed">Entrega en puntos acordados con pago por transferencia o en efectivo, o envío por paquetería con pago por adelantado.</p>
      </div>
    </div>
  );
}
