'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { sb } from '@/lib/supabase';
import { uploadFiles } from '@/lib/upload';
import { money, hhmm, fmtDate, waLink } from '@/lib/format';

export default function OrderPage() {
  const { ref } = useParams();
  const key = `gj_order_${ref}`;
  const [o, setO] = useState(null);
  const [cfg, setCfg] = useState({});
  const [state, setState] = useState('loading'); // loading | ok | missing
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const file = useRef(null);

  const load = useCallback(async () => {
    try {
      const [a, b] = await Promise.all([sb().rpc('get_order', { p_ref: ref }), sb().from('settings').select('key,value')]);
      if (a.error || b.error) throw a.error || b.error;
      if (!a.data) return setState((s) => (s === 'ok' ? s : 'missing'));
      const settings = Object.fromEntries((b.data || []).map((r) => [r.key, r.value]));
      setO(a.data); setCfg(settings); setState('ok');
      localStorage.setItem(key, JSON.stringify({ o: a.data, cfg: settings }));
    } catch {
      /* sin señal: seguimos con lo guardado en el teléfono */
    }
  }, [ref, key]);

  useEffect(() => {
    try {
      const c = JSON.parse(localStorage.getItem(key) || 'null');
      if (c) { setO(c.o); setCfg(c.cfg); setState('ok'); }
    } catch {}
    load();
    const t1 = setInterval(load, 30000);
    const t2 = setInterval(() => setNow(Date.now()), 10000); // el aviso de llegada se calcula en el dispositivo
    return () => { clearInterval(t1); clearInterval(t2); };
  }, [load, key]);

  const sendProof = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setBusy(true); setMsg('');
    try {
      const [path] = await uploadFiles('proofs', ref, [f]);
      const { error } = await sb().rpc('attach_proof', { p_ref: ref, p_path: path });
      if (error) throw error;
      setMsg('Comprobante enviado.');
      await load();
    } catch (err) { setMsg('No pudimos subir el archivo (máx. 5 MB, imagen o PDF). Intenta de nuevo.'); }
    setBusy(false);
    e.target.value = '';
  };

  if (state === 'loading') return <p className="text-center py-24 text-ink/60">Buscando tu pedido…</p>;
  if (state === 'missing')
    return (
      <div className="max-w-md mx-auto px-5 py-24 text-center">
        <h1 className="text-4xl">No encontramos ese pedido</h1>
        <p className="mt-3 text-ink/60">Revisa que el número de referencia esté completo.</p>
        <Link href="/" className="btn mt-8">Ir a la tienda</Link>
      </div>
    );

  const zoneOrder = o.delivery_type === 'zone';
  const at = o.delivery_at ? new Date(o.delivery_at).getTime() : null;
  const done = o.status === 'delivered' || o.status === 'cancelled';
  const arrived = zoneOrder && !o.arrival_hold && !done && at && now >= at;
  const hold = zoneOrder && o.arrival_hold && !done;

  let banner = null;
  if (o.status === 'cancelled') banner = { t: cfg.phrase_cancelled, tone: 'ink' };
  else if (o.status === 'delivered') banner = { t: cfg.phrase_delivered, tone: 'gold' };
  else if (o.status === 'shipped') banner = { t: cfg.phrase_shipped, tone: 'gold' };
  else if (arrived) banner = { t: cfg.phrase_arrival, tone: 'arrival' };
  else if (hold) banner = { t: cfg.phrase_hold, tone: 'rose' };
  else if (zoneOrder) banner = { t: cfg.phrase_upcoming, tone: 'rose' };

  const payLine = o.payment_status === 'paid' ? cfg.phrase_paid : o.payment_status === 'proof' ? cfg.phrase_proof : o.payment_method === 'cash' ? cfg.phrase_cash : cfg.phrase_pending;
  const mapUrl = o.zone ? `https://www.google.com/maps/search/?api=1&query=${o.zone.lat},${o.zone.lng}` : null;

  return (
    <div className="max-w-2xl mx-auto px-5 pt-10 pb-6">
      <p className="text-sm text-rose">{cfg.phrase_order_created}</p>
      <h1 className="text-4xl mt-1">Pedido <span className="tracking-[.12em]">{o.ref}</span></h1>
      <p className="text-sm text-ink/60 mt-1">Guarda esta página o anota tu referencia para seguir tu pedido.</p>

      {banner?.t && (
        <motion.div key={banner.tone} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}
          className={`mt-8 p-6 text-center border ${banner.tone === 'arrival' ? 'bg-gold text-white border-gold' : banner.tone === 'ink' ? 'bg-ink text-white border-ink' : 'bg-blush border-nude'}`} role="status" aria-live="polite">
          <p className={`${banner.tone === 'arrival' ? 'font-script text-4xl' : 'font-serif text-2xl'}`}>{banner.t}</p>
        </motion.div>
      )}

      {zoneOrder && o.zone && (
        <section className="panel mt-6">
          <h2 className="text-2xl">Tu entrega</h2>
          <p className="mt-2">{o.zone.name}</p>
          <p className="text-sm text-ink/60">{o.zone.address}</p>
          <p className="mt-2 text-sm capitalize">{fmtDate(o.delivery_date)} · {hhmm(o.delivery_time)}</p>
          <a href={mapUrl} target="_blank" rel="noreferrer" className="btn-ghost btn-sm mt-4">Cómo llegar</a>
        </section>
      )}
      {!zoneOrder && (
        <section className="panel mt-6">
          <h2 className="text-2xl">Envío por paquetería</h2>
          <p className="mt-2 text-sm text-ink/70">{o.region_name}</p>
          <p className="text-sm text-ink/60 whitespace-pre-line">{o.address}</p>
          {o.tracking && <p className="mt-3 text-sm">Guía de rastreo: <strong className="font-medium">{o.tracking}</strong></p>}
        </section>
      )}

      <section className="panel mt-6">
        <h2 className="text-2xl">Pago</h2>
        <p className="mt-2 text-sm">{payLine}</p>
        {o.payment_method === 'transfer' && o.payment_status !== 'paid' && o.status !== 'cancelled' && (
          <div className="mt-4 text-sm bg-blush p-4 space-y-1">
            <p>Banco: <strong className="font-medium">{cfg.bank_name}</strong></p>
            <p>Titular: <strong className="font-medium">{cfg.bank_holder}</strong></p>
            <p>CLABE o cuenta: <strong className="font-medium">{cfg.bank_clabe}</strong></p>
            <p>Monto: <strong className="font-medium">{money(o.total)}</strong></p>
            <p>Concepto o referencia: <strong className="font-medium tracking-[.1em]">{o.ref}</strong></p>
          </div>
        )}
        {o.payment_method === 'transfer' && o.payment_status !== 'paid' && o.status !== 'cancelled' && (
          <div className="mt-4">
            <input ref={file} type="file" accept="image/*,application/pdf" className="hidden" onChange={sendProof} />
            <button className="btn-ghost" disabled={busy} onClick={() => file.current.click()}>{busy ? 'Subiendo…' : o.proof_uploaded ? 'Enviar otro comprobante' : 'Subir mi comprobante'}</button>
            {msg && <p className="mt-2 text-sm text-rose" role="status">{msg}</p>}
          </div>
        )}
      </section>

      <section className="panel mt-6">
        <h2 className="text-2xl">Resumen</h2>
        <ul className="mt-3 text-sm divide-y divide-nude/50">
          {o.items.map((i, k) => <li key={k} className="py-2 flex justify-between"><span>{i.qty} × {i.name}</span><span>{money(i.qty * i.price)}</span></li>)}
        </ul>
        <dl className="mt-3 text-sm space-y-1">
          {Number(o.discount) > 0 && <div className="flex justify-between text-rose"><dt>Descuento</dt><dd>-{money(o.discount)}</dd></div>}
          {Number(o.shipping_cost) > 0 && <div className="flex justify-between"><dt>Envío</dt><dd>{money(o.shipping_cost)}</dd></div>}
          <div className="flex justify-between text-lg pt-2 border-t border-nude"><dt>Total</dt><dd>{money(o.total)}</dd></div>
        </dl>
      </section>

      {cfg.whatsapp && <p className="mt-8 text-center"><a className="btn-ghost" href={waLink(cfg.whatsapp, `Hola, soy ${o.customer_name}. Mi pedido es ${o.ref}.`)} target="_blank" rel="noreferrer">Escribir por WhatsApp</a></p>}
    </div>
  );
}
