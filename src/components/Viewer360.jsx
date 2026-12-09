'use client';
import { useEffect, useRef, useState } from 'react';

/** Visor 360°: arrastra o usa el control para girar la bolsa (secuencia de imágenes). */
export default function Viewer360({ frames, alt }) {
  const [i, setI] = useState(0);
  const drag = useRef(null);
  const box = useRef(null);
  const n = frames.length;

  useEffect(() => { frames.forEach((src) => { const im = new Image(); im.src = src; }); }, [frames]);

  const move = (x) => {
    if (!drag.current) return;
    const w = box.current.clientWidth;
    const step = Math.round(((x - drag.current.x) / w) * n * 1.4);
    setI((((drag.current.i - step) % n) + n) % n);
  };

  return (
    <div>
      <div
        ref={box}
        className="relative aspect-square bg-blush select-none touch-pan-y cursor-grab active:cursor-grabbing overflow-hidden"
        onPointerDown={(e) => { drag.current = { x: e.clientX, i }; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => move(e.clientX)}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        <img src={frames[i]} alt={`${alt} · vista 360°`} className="w-full h-full object-cover pointer-events-none" draggable={false} />
        <span className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-white/85 px-3 py-1 text-[11px] text-ink">Arrastra para girar</span>
      </div>
      <input type="range" min={0} max={n - 1} value={i} onChange={(e) => setI(+e.target.value)} className="w-full mt-3 accent-[#B8924A]" aria-label="Girar bolsa" />
    </div>
  );
}
