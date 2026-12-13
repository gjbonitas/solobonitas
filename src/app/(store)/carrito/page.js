'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { sb, getBranch } from '@/lib/supabase';
import { useCart } from '@/lib/cart';
import { money, DAYS, hhmm, isoLocal } from '@/lib/format';

const ZoneMap = dynamic(() => import('@/components/ZoneMap'), { ssr: false, loading: () => <div className="h-72 bg-blush" /> });

export default function Checkout() {
  const router = useRouter();
  const { items, setQty, remove, clear, subtotal, ready } = useCart();
  const [branch, setBranch] = useState(null);
  const [zones, setZones] = useState([]);
  const [regions, setRegions] = useState([]);
  const [f, setF] = useState({ name: '', phone: '', type: 'zone', zone: '', option: '', region: '', address: '', pay: 'transfer', code: '' });
  const [pct, setPct] = useState(0);
  const [couponMsg, setCouponMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));

  useEffect(() => {
    (async () => {
      try {
        const client = sb();
        const b = await getBranch(client);
        if (!b) {
          setErr('No encontramos una sucursal activa para completar tu pedido.');
          return;
        }
        setBranch(b);
        const [z, r] = await Promise.all([
          client.from('zones').select('*, zone_slots(*)').eq('branch_id', b.id).order('name'),
          client.from('shipping_regions').select('*').eq('branch_id', b.id).order('name'),
        ]);
        if (z.error) throw z.error;
        if (r.error) throw r.error;
        setZones((z.data || []).filter((x) => x.zone_slots?.length));
        setRegions(r.data || []);
        try { const saved = JSON.parse(localStorage.getItem('gj_customer') || '{}'); setF((s) => ({ ...s, name: saved.name || '', phone: saved.phone || '' })); } catch {}
      } catch (error) {
        console.error('No se pudieron cargar las opciones de la tienda:', error);
        setErr('No pudimos cargar las opciones de entrega. Recarga la página e intenta de nuevo.');
      }
    })();
  }, []);

  const zone = zones.find((z) => z.id === f.zone);
  const options = useMemo(() => {
    if (!zone) return [];
    const out = [];
    const today = new Date(); today.setHours(0, 0, 0, 0);
    zone.zone_slots.filter((s) => s.active).forEach((s) => {
      let found = 0;
      for (let d = 0; d < 35 && found < 3; d++) {
        const day = new Date(today); day.setDate(today.getDate() + d);
        if (day.getDay() === s.weekday) { found++; out.push({ key: `${s.id}|${isoLocal(day)}`, slot: s, date: isoLocal(day), ts: day.getTime() }); }
      }
    });
    return out.sort((a, b) => a.ts - b.ts);
  }, [zone]);

  const region = regions.find((r) => r.id === f.region);
  const shipping = f.type === 'shipping' ? Number(region?.price || 0) : 0;
  const discount = Math.round(subtotal * pct) / 100;
  const total = subtotal - discount + shipping;
  const pay = f.type === 'shipping' ? 'transfer' : f.pay;

  const applyCoupon = async () => {
    setCouponMsg('');
    if (!f.code.trim()) return setPct(0);
    const { data } = await sb().rpc('validate_coupon', { p_code: f.code });
    if (data) { setPct(Number(data)); setCouponMsg(`Cupón aplicado: ${Number(data)}% de descuento.`); }
    else { setPct(0); setCouponMsg('Ese cupón no es válido.'); }
  };

  const submit = async () => {
    setErr('');
    const [slotId, date] = f.option.split('|');
    const payload = {
      branch_id: branch.id, customer_name: f.name, phone: f.phone, delivery_type: f.type, payment_method: pay, coupon: pct ? f.code : '',
      zone_id: f.type === 'zone' ? f.zone : null, slot_id: f.type === 'zone' ? slotId : null, delivery_date: f.type === 'zone' ? date : null,
      region_id: f.type === 'shipping' ? f.region : null, address: f.type === 'shipping' ? f.address : null,
      items: items.map((i) => ({ product_id: i.id, qty: i.qty })),
    };
    setBusy(true);
    const { data, error } = await sb().rpc('create_order', { p: payload });
    setBusy(false);
    if (error) return setErr(error.message);
    try { localStorage.setItem('gj_customer', JSON.stringify({ name: f.name, phone: f.phone })); } catch {}
    clear();
    router.push(`/pedido/${data.ref}`);
  };

  if (ready && items.length === 0)
    return (
      <div className="max-w-xl mx-auto px-5 py-24 text-center">
        <h1 className="text-4xl">Tu bolsa está vacía</h1>
        <p className="mt-3 text-ink/60">Elige una bolsa de la colección para empezar.</p>
        <Link href="/#coleccion" className="btn mt-8">Ver la colección</Link>
      </div>
    );

  const ready2 = f.name.trim() && f.phone.trim() && (f.type === 'zone' ? f.zone && f.option : f.region && f.address.trim());

  return (
    <div className="max-w-5xl mx-auto px-5 pt-10 grid lg:grid-cols-[1fr_340px] gap-10 items-start">
      <div className="space-y-10">
        <section>
          <h1 className="text-4xl">Tu pedido</h1>
          <div className="mt-5 divide-y divide-nude/60 border-y border-nude/60">
            {items.map((i) => (
              <div key={i.id} className="py-4 flex gap-4 items-center">
                <img src={i.image} alt="" className="w-16 h-16 object-cover bg-blush" />
                <div className="flex-1 min-w-0">
                  <p className="truncate">{i.name}</p>
                  <p className="text-sm text-rose">{money(i.price)}</p>
                </div>
                <div className="flex items-center border border-nude">
                  <button className="px-2.5 py-1" onClick={() => setQty(i.id, i.qty - 1)} aria-label="Menos">−</button>
                  <span className="w-7 text-center text-sm">{i.qty}</span>
                  <button className="px-2.5 py-1" onClick={() => setQty(i.id, i.qty + 1)} aria-label="Más">+</button>
                </div>
                <button className="text-sm text-ink/50 hover:text-rose" onClick={() => remove(i.id)}>Quitar</button>
              </div>
            ))}
          </div>
        </section>

        <section className="grid sm:grid-cols-2 gap-4">
          <div><label className="label" htmlFor="n">Tu nombre</label><input id="n" className="input" value={f.name} onChange={(e) => set('name', e.target.value)} autoComplete="name" /></div>
          <div><label className="label" htmlFor="p">Tu WhatsApp</label><input id="p" className="input" inputMode="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} autoComplete="tel" /></div>
        </section>

        <section>
          <h2 className="text-2xl">¿Cómo la recibes?</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink/70">
            Nuestra forma principal de venta es entregar en un punto medio acordado. Elige el lugar, el día y la hora que te convengan; si no puedes acudir, también contamos con envío por paquetería.
          </p>
          <div className="mt-4 grid sm:grid-cols-2 gap-3">
            {[['zone', 'Punto medio (opción principal)', 'Recoge tu bolsa en el lugar, día y hora acordados. Puedes pagar al recibirla o por transferencia.'], ['shipping', 'Envío por paquetería', 'Para cuando no puedes acudir al punto. El pago es por transferencia y por adelantado.']].map(([k, t, d]) => (
              <button key={k} onClick={() => set('type', k)} className={`text-left p-4 border transition-colors ${f.type === k ? 'border-gold bg-blush' : 'border-nude hover:border-gold'}`} aria-pressed={f.type === k}>
                <span className="block text-lg">{t}</span><span className="text-sm text-ink/60">{d}</span>
              </button>
            ))}
          </div>

          {f.type === 'zone' ? (
            zones.length === 0 ? <p className="mt-5 text-sm text-ink/60">Por ahora no hay puntos de entrega disponibles. Elige paquetería o escríbenos.</p> : (
              <div className="mt-5 space-y-4">
                <ZoneMap zones={zones} selectedId={f.zone} onSelect={(id) => { set('zone', id); set('option', ''); }} />
                <div className="grid sm:grid-cols-2 gap-3">
                  {zones.map((z) => (
                    <button key={z.id} onClick={() => { set('zone', z.id); set('option', ''); }} className={`text-left p-3 border ${f.zone === z.id ? 'border-gold bg-blush' : 'border-nude hover:border-gold'}`}>
                      <span className="block">{z.name}</span><span className="text-sm text-ink/60">{z.address}</span>
                    </button>
                  ))}
                </div>
                {zone && (
                  <div>
                    <p className="label">Día y hora</p>
                    <div className="grid sm:grid-cols-2 gap-2">
                      {options.map((o) => (
                        <button key={o.key} onClick={() => set('option', o.key)} className={`p-3 text-left text-sm border ${f.option === o.key ? 'border-gold bg-blush' : 'border-nude hover:border-gold'}`}>
                          {DAYS[o.slot.weekday]} {new Date(o.date + 'T12:00:00').toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })} · {hhmm(o.slot.start_time)} a {hhmm(o.slot.end_time)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )
          ) : (
            <div className="mt-5 grid gap-4">
              <div>
                <label className="label" htmlFor="r">Región</label>
                <select id="r" className="input" value={f.region} onChange={(e) => set('region', e.target.value)}>
                  <option value="">Elige tu región</option>
                  {regions.map((r) => <option key={r.id} value={r.id}>{r.name} · {money(r.price)}</option>)}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="a">Dirección completa</label>
                <textarea id="a" rows={3} className="input" placeholder="Calle, número, colonia, código postal, ciudad, estado y referencias" value={f.address} onChange={(e) => set('address', e.target.value)} />
              </div>
            </div>
          )}
        </section>

        <section>
          <h2 className="text-2xl">Forma de pago</h2>
          {f.type === 'shipping' ? (
            <p className="mt-3 text-sm text-ink/70">Para el envío, transfiere el total antes de que preparemos tu pedido. Al confirmarlo recibirás una referencia: úsala como concepto y comparte tu comprobante.</p>
          ) : (
            <div className="mt-4 grid sm:grid-cols-2 gap-3">
              {[['transfer', 'Transferencia', 'Usa tu referencia como concepto y envía el comprobante después de confirmar.'], ['cash', 'Efectivo', 'Paga al recibir tu bolsa en el punto medio acordado.']].map(([k, t, d]) => (
                <button key={k} onClick={() => set('pay', k)} className={`text-left p-4 border transition-colors ${f.pay === k ? 'border-[#a63d5b] bg-[#b94466] text-white shadow-sm' : 'border-nude hover:border-[#b94466] hover:bg-[#fff1f5]'}`} aria-pressed={f.pay === k}>
                  <span className="block text-lg">{t}</span><span className={`text-sm ${f.pay === k ? 'text-white/90' : 'text-ink/60'}`}>{d}</span>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      <aside className="panel lg:sticky lg:top-24 space-y-4">
        <h2 className="text-2xl">Resumen</h2>
        <div className="flex gap-2">
          <input className="input" placeholder="Cupón de descuento" value={f.code} onChange={(e) => set('code', e.target.value.toUpperCase())} aria-label="Cupón" />
          <button className="btn-ghost btn-sm" onClick={applyCoupon}>Aplicar</button>
        </div>
        {couponMsg && <p className="text-sm text-rose">{couponMsg}</p>}
        <dl className="text-sm space-y-2">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{money(subtotal)}</dd></div>
          {discount > 0 && <div className="flex justify-between text-rose"><dt>Descuento</dt><dd>-{money(discount)}</dd></div>}
          {f.type === 'shipping' && <div className="flex justify-between"><dt>Envío</dt><dd>{region ? money(shipping) : 'Elige región'}</dd></div>}
          <div className="flex justify-between text-lg pt-3 border-t border-nude"><dt>Total</dt><dd>{money(total)}</dd></div>
        </dl>
        {err && <p className="text-sm text-red-700" role="alert">{err}</p>}
        <button className="btn btn-pay w-full" disabled={!ready2 || busy || !branch} onClick={submit}>{busy ? 'Creando pedido…' : 'Confirmar pedido'}</button>
        <p className="text-xs text-ink/60">No necesitas crear cuenta. Al confirmar verás tu referencia y un comprobante imprimible. Si elegiste punto medio, preséntate en el lugar y horario acordados.</p>
      </aside>
    </div>
  );
}
