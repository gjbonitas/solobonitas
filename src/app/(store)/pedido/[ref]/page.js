'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { motion, useReducedMotion } from 'framer-motion';
import Link from 'next/link';
import { sb } from '@/lib/supabase';
import { uploadFiles } from '@/lib/upload';
import { money, hhmm, fmtDate, waLink } from '@/lib/format';

function loadImageAsPng(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const timeout = setTimeout(() => {
      image.src = '';
      reject(new Error('La imagen tardó demasiado en cargar.'));
    }, 8000);
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      clearTimeout(timeout);
      try {
        const canvas = document.createElement('canvas');
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('No se pudo preparar la imagen.');
        context.drawImage(image, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      } catch (error) {
        reject(error);
      }
    };
    image.onerror = () => {
      clearTimeout(timeout);
      reject(new Error('No se pudo cargar la imagen.'));
    };
    image.src = src;
  });
}

export default function OrderPage() {
  const { ref } = useParams();
  const reduceMotion = useReducedMotion();
  const key = `gj_order_${ref}`;
  const [o, setO] = useState(null);
  const [cfg, setCfg] = useState({});
  const [state, setState] = useState('loading'); // loading | ok | missing
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadMsg, setDownloadMsg] = useState('');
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

  const downloadTicket = async () => {
    if (!o) return;
    setDownloading(true);
    setDownloadMsg('');
    try {
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [80, 600] });
      let missingPhotos = o.items.some((item) => !item.image);
      const photos = await Promise.all(o.items.map(async (item) => {
        if (!item.image) return null;
        try {
          return await loadImageAsPng(item.image);
        } catch (error) {
          console.warn('No se pudo incluir una foto en el ticket.', error);
          missingPhotos = true;
          return null;
        }
      }));
      let y = 12;

      const center = (text, size = 10, style = 'normal') => {
        doc.setFont('helvetica', style);
        doc.setFontSize(size);
        doc.text(String(text), 40, y, { align: 'center' });
        y += size * 0.35 + 2;
      };
      const text = (value, size = 8.5, style = 'normal') => {
        doc.setFont('helvetica', style);
        doc.setFontSize(size);
        const lines = doc.splitTextToSize(String(value), 64);
        doc.text(lines, 8, y);
        y += lines.length * (size * 0.35 + 0.8);
      };
      const dashedLine = () => {
        doc.setDrawColor(170, 155, 150);
        doc.setLineDashPattern([1, 1], 0);
        doc.line(8, y, 72, y);
        doc.setLineDashPattern([], 0);
        y += 5;
      };

      let logo = null;
      try {
        logo = await loadImageAsPng('/icon.svg');
      } catch (error) {
        console.warn('No se pudo cargar el logo del ticket.', error);
      }
      if (logo) {
        doc.addImage(logo, 'PNG', 32, y - 5, 16, 16);
      } else {
        doc.setDrawColor(184, 146, 74);
        doc.setTextColor(184, 146, 74);
        doc.circle(40, y + 3, 7, 'S');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.text('GJ', 40, y + 4, { align: 'center' });
        doc.setTextColor(0, 0, 0);
      }
      y += 14;
      center('GJ JOLI', 15, 'bold');
      center('COMPROBANTE DE COMPRA', 8);
      y += 2;
      dashedLine();
      center('NUMERO DE REFERENCIA', 7);
      center(o.ref, 16, 'bold');
      dashedLine();
      text(`Cliente: ${o.customer_name}`, 8.5);
      y += 2;

      for (const [index, item] of o.items.entries()) {
        if (photos[index]) {
          doc.addImage(photos[index], 'PNG', 8, y, 16, 16);
        } else {
          doc.setDrawColor(220, 207, 202);
          doc.rect(8, y, 16, 16);
          doc.setFontSize(6);
          doc.text('Sin foto', 16, y + 8.5, { align: 'center' });
        }
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        const name = doc.splitTextToSize(`${item.qty} x ${item.name}`, 36);
        doc.text(name, 27, y + 4);
        doc.text(money(item.qty * item.price), 72, y + 4, { align: 'right' });
        y += Math.max(16, name.length * 4.2) + 2;
      }

      if (Number(o.discount) > 0) {
        text(`Descuento: -${money(o.discount)}`, 8.5);
      }
      if (Number(o.shipping_cost) > 0) {
        text(`Envio: ${money(o.shipping_cost)}`, 8.5);
      }
      dashedLine();
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text('TOTAL', 8, y);
      doc.text(money(o.total), 72, y, { align: 'right' });
      y += 8;
      dashedLine();

      text('ENTREGA', 7, 'bold');
      if (o.delivery_type === 'zone' && o.zone) {
        text(o.zone.name, 8.5);
        text(o.zone.address, 8.5);
        text(`${fmtDate(o.delivery_date)} - ${hhmm(o.delivery_time)}`, 8.5);
      } else {
        text(`Paqueteria - ${o.region_name}`, 8.5);
        text(o.address, 8.5);
      }
      y += 2;
      text(`Pago: ${o.payment_method === 'cash' ? 'Efectivo al recibir' : 'Transferencia'}`, 8.5);
      if (o.payment_method === 'transfer' && o.status !== 'cancelled') {
        if (cfg.bank_name) text(`Banco: ${cfg.bank_name}`, 8.5);
        if (cfg.bank_holder) text(`Titular: ${cfg.bank_holder}`, 8.5);
        if (cfg.bank_clabe) text(`CLABE o cuenta: ${cfg.bank_clabe}`, 8.5);
        text(`Monto: ${money(o.total)}`, 8.5);
        text(`Concepto: ${o.ref}`, 8.5);
      }
      y += 2;
      text('INSTRUCCIONES', 7, 'bold');
      const ticketInstructions = o.status === 'cancelled'
        ? 'Pedido cancelado. No realices pagos.'
        : o.payment_status === 'paid'
          ? 'Pago confirmado. Conserva este comprobante.'
          : o.payment_method === 'cash'
            ? 'Paga en efectivo al recibir tu pedido.'
            : o.payment_status === 'proof'
              ? 'Recibimos tu comprobante; espera la confirmacion.'
              : 'Transfiere el total con tu referencia como concepto y sube tu comprobante en la pagina del pedido.';
      text(ticketInstructions, 8);
      y += 4;
      center('Gracias por tu compra', 8);
      center('Solo para bonitas', 7);
      doc.internal.pageSize.setHeight(y + 8);

      doc.save(`comprobante-${o.ref}.pdf`);
      if (missingPhotos) setDownloadMsg('Ticket descargado; algunas fotos no estaban disponibles.');
    } catch (err) {
      console.error('No se pudo generar el PDF del ticket:', err);
      setDownloadMsg('No pudimos generar el PDF. Intenta de nuevo.');
    } finally {
      setDownloading(false);
    }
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
  const paymentInstructions = o.status === 'cancelled'
    ? 'Este pedido fue cancelado. No realices ningún pago; si ya pagaste, contáctanos por WhatsApp.'
    : o.payment_status === 'paid'
      ? 'Tu pago está confirmado. Conserva este comprobante y revisa aquí cualquier actualización de tu pedido.'
      : o.payment_method === 'cash'
        ? 'No necesitas transferir ahora. Lleva el importe en efectivo al punto medio, en el día y horario acordados.'
        : o.payment_status === 'proof'
          ? 'Ya recibimos tu comprobante y estamos revisando el pago. No necesitas volver a subirlo; te avisaremos cuando quede confirmado.'
          : 'Realiza la transferencia por el total. Escribe tu número de referencia como concepto y después sube aquí una foto o PDF del comprobante. Prepararemos el pedido cuando confirmemos el pago.';
  const ticketInstructions = o.status === 'cancelled'
    ? 'Pedido cancelado. No realices pagos.'
    : o.payment_status === 'paid'
      ? 'Pago confirmado. Conserva este comprobante.'
      : o.payment_method === 'cash'
        ? 'Paga en efectivo al recibir tu pedido.'
        : o.payment_status === 'proof'
          ? 'Recibimos tu comprobante; espera la confirmación.'
          : 'Transfiere el total con tu referencia como concepto y sube tu comprobante en la página del pedido.';

  return (
    <div className="max-w-2xl mx-auto px-5 pt-10 pb-6">
      <p className="text-sm text-rose">{cfg.phrase_order_created}</p>
      <h1 className="text-4xl mt-1">Pedido <span className="tracking-[.12em]">{o.ref}</span></h1>
      <p className="text-sm text-ink/60 mt-1">Guarda esta página o imprime tu comprobante. Tu referencia te sirve para identificar y consultar el pedido.</p>

      <div className="receipt-print-area mt-8">
        <motion.section
          className="receipt-ticket mx-auto max-w-sm border border-dashed border-rose/50 bg-white p-5 shadow-sm"
          initial={{ y: 28, opacity: 0, rotateX: -8 }}
          animate={{ y: 0, opacity: 1, rotateX: 0 }}
          transition={{ type: 'spring', stiffness: 100, damping: 16, delay: 0.15 }}
          aria-label="Comprobante de compra"
        >
          <div className="text-center">
            <img src="/icon.svg" alt="" className="mx-auto h-12 w-12" />
            <p className="mt-1 font-serif text-xl tracking-[.2em]">GJ JOLI</p>
            <p className="mt-1 text-[10px] uppercase tracking-[.18em] text-ink/60">Comprobante de compra</p>
            <p className="mt-4 text-xs uppercase tracking-[.14em] text-ink/60">Número de referencia</p>
            <p className="mt-1 font-serif text-3xl tracking-[.16em]">{o.ref}</p>
          </div>
          <div className="my-4 border-t border-dashed border-nude" />
          <p className="text-sm"><span className="text-ink/60">Cliente:</span> {o.customer_name}</p>
          <ul className="mt-3 divide-y divide-nude/50 text-sm">
            {o.items.map((i, k) => (
              <li key={k} className="flex justify-between gap-3 py-2">
                <span className="flex min-w-0 items-center gap-2">
                  {i.image && <img src={i.image} alt={i.name} className="h-12 w-12 shrink-0 rounded-sm bg-blush object-cover" />}
                  <span>{i.qty} × {i.name}</span>
                </span>
                <span className="shrink-0">{money(i.qty * i.price)}</span>
              </li>
            ))}
          </ul>
          {Number(o.discount) > 0 && <p className="mt-2 flex justify-between text-sm"><span>Descuento</span><span>-{money(o.discount)}</span></p>}
          {Number(o.shipping_cost) > 0 && <p className="mt-1 flex justify-between text-sm"><span>Envío</span><span>{money(o.shipping_cost)}</span></p>}
          <div className="my-3 border-t border-dashed border-nude" />
          <p className="flex justify-between font-medium"><span>Total</span><span>{money(o.total)}</span></p>
          <div className="my-3 border-t border-dashed border-nude" />
          <p className="text-xs uppercase tracking-[.12em] text-ink/60">Entrega</p>
          {zoneOrder && o.zone ? (
            <div className="mt-1 text-sm">
              <p>{o.zone.name}</p>
              <p className="text-ink/60">{o.zone.address}</p>
              <p className="mt-1 capitalize">{fmtDate(o.delivery_date)} · {hhmm(o.delivery_time)}</p>
            </div>
          ) : (
            <div className="mt-1 text-sm">
              <p>Paquetería · {o.region_name}</p>
              <p className="text-ink/60">{o.address}</p>
            </div>
          )}
          <p className="mt-3 text-xs">Pago: {o.payment_method === 'cash' ? 'Efectivo al recibir' : 'Transferencia'}</p>
          {o.payment_method === 'transfer' && o.status !== 'cancelled' && (
            <div className="mt-3 border-t border-dashed border-nude pt-3 text-xs">
              <p className="font-medium uppercase tracking-[.12em]">Datos de pago</p>
              {cfg.bank_name && <p className="mt-1">Banco: {cfg.bank_name}</p>}
              {cfg.bank_holder && <p>Titular: {cfg.bank_holder}</p>}
              {cfg.bank_clabe && <p className="break-all">CLABE o cuenta: {cfg.bank_clabe}</p>}
              <p>Monto: {money(o.total)}</p>
              <p>Concepto o referencia: {o.ref}</p>
            </div>
          )}
          <div className="mt-3 border-t border-dashed border-nude pt-3 text-xs">
            <p className="uppercase tracking-[.12em] text-ink/60">Instrucciones</p>
            <p className="mt-1">{ticketInstructions}</p>
          </div>
          <p className="mt-4 text-center text-xs text-ink/60">Gracias por tu compra · Solo para bonitas</p>
        </motion.section>
        <motion.div
          className="receipt-printer no-print"
          animate={reduceMotion ? undefined : { y: [0, -2, 0] }}
          transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
          aria-hidden="true"
        >
          <motion.div
            className="receipt-printer-paper"
            animate={reduceMotion ? undefined : { y: [8, -8, 8], opacity: [0.35, 1, 0.35] }}
            transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
          >
            <span />
            <span />
          </motion.div>
          <div className="receipt-printer-slot" />
          <div className="receipt-printer-controls">
            <motion.span
              animate={reduceMotion ? undefined : { opacity: [0.45, 1, 0.45] }}
              transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
            />
            <span />
          </div>
        </motion.div>
        <div className="no-print mt-5 flex flex-col items-center gap-2">
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" className="btn btn-pay" disabled={downloading} onClick={downloadTicket}>
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v12m0 0 5-5m-5 5-5-5M5 21h14" />
              </svg>
              {downloading ? 'Generando PDF…' : 'Descargar ticket'}
            </button>
            <button type="button" className="btn-ghost" onClick={() => window.print()}>
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7">
                <path strokeLinecap="round" strokeLinejoin="round" d="M7 8V3h10v5M7 17H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2m-10-3h10v7H7z" />
              </svg>
              Imprimir
            </button>
          </div>
          {downloadMsg && <p className="text-sm text-rose" role="alert">{downloadMsg}</p>}
          <p className="text-xs text-ink/55">Guarda el comprobante en PDF o imprímelo.</p>
        </div>
      </div>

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
        <p className="mt-2 text-sm leading-relaxed text-ink/70">{paymentInstructions}</p>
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
