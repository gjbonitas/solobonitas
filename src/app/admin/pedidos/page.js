'use client';
import { useEffect, useMemo, useState } from 'react';
import { sb } from '@/lib/supabase';
import { useAdmin } from '@/lib/admin';
import { money, hhmm, fmtDate, waLink } from '@/lib/format';
import { Badge, Loading } from '@/components/AdminUI';

const STATUS = { new: 'Nuevo', confirmed: 'Confirmado', shipped: 'Enviado', delivered: 'Entregado', cancelled: 'Cancelado' };
const PAY = { pending: ['Pago pendiente', 'warn'], proof: ['Comprobante recibido', 'warn'], paid: ['Pago completo', 'ok'] };

export default function Pedidos() {
  const { branch } = useAdmin();
  const [list, setList] = useState(null);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('open');
  const [err, setErr] = useState('');

  const load = async () => {
    const { data } = await sb().from('orders').select('*, order_items(*), zones(name)').eq('branch_id', branch.id).order('created_at', { ascending: false });
    setList(data || []);
  };
  useEffect(() => { setList(null); load(); }, [branch.id]);

  const patch = async (id, p) => { setErr(''); const { error } = await sb().from('orders').update(p).eq('id', id); if (error) setErr(error.message); load(); };
  const markPaid = (o) => patch(o.id, { payment_status: 'paid', paid_at: new Date().toISOString() });
  const cancel = async (o) => { if (!confirm(`¿Cancelar ${o.ref}? Las piezas regresan al stock.`)) return; const { error } = await sb().rpc('cancel_order', { p_id: o.id }); if (error) setErr(error.message); load(); };
  const deliver = (o) => patch(o.id, { status: 'delivered', ...(o.payment_status !== 'paid' && o.payment_method === 'cash' ? { payment_status: 'paid', paid_at: new Date().toISOString() } : {}) });
  const ship = async (o) => { const t = prompt('Número de guía de la paquetería (puedes dejarlo vacío):', o.tracking || ''); if (t === null) return; patch(o.id, { status: 'shipped', tracking: t.trim() || null }); };
  const proof = async (o) => { const { data, error } = await sb().storage.from('proofs').createSignedUrl(o.proof_url, 300); if (error) return setErr('No se pudo abrir el comprobante.'); window.open(data.signedUrl, '_blank'); };
  const hold = (ids, v) => Promise.all(ids.map((id) => sb().from('orders').update({ arrival_hold: v }).eq('id', id))).then(load);

  const shown = useMemo(() => (list || []).filter((o) => {
    if (q && !`${o.ref} ${o.customer_name} ${o.phone}`.toLowerCase().includes(q.toLowerCase())) return false;
    if (filter === 'open') return !['delivered', 'cancelled'].includes(o.status);
    if (filter === 'unpaid') return o.payment_status !== 'paid' && o.status !== 'cancelled';
    return filter === 'all' || o.status === filter;
  }), [list, q, filter]);

  const groups = useMemo(() => {
    const g = {};
    (list || []).filter((o) => o.delivery_type === 'zone' && ['new', 'confirmed'].includes(o.status)).forEach((o) => {
      const k = `${o.zones?.name}|${o.delivery_date}`; (g[k] ||= { zone: o.zones?.name, date: o.delivery_date, ids: [], held: 0 }); g[k].ids.push(o.id); if (o.arrival_hold) g[k].held++;
    });
    return Object.values(g).sort((a, b) => a.date.localeCompare(b.date));
  }, [list]);

  if (!list) return <Loading />;
  return (
    <div className="space-y-6">
      <h1 className="text-3xl">Pedidos</h1>
      {err && <p className="text-sm text-red-700" role="alert">{err}</p>}

      {groups.length > 0 && (
        <div className="panel">
          <h2 className="text-xl">Entregas en puntos</h2>
          <p className="text-sm text-ink/60 mb-3">A la hora acordada el cliente ve “ya estamos ahí”. Si aún no llegas, márcalo aquí y verá el otro mensaje.</p>
          <div className="space-y-2">
            {groups.map((g) => (
              <div key={g.zone + g.date} className="flex flex-wrap items-center justify-between gap-2 text-sm border-b border-nude/40 pb-2">
                <span><strong className="font-medium">{g.zone}</strong> · <span className="capitalize">{fmtDate(g.date)}</span> · {g.ids.length} pedido(s)</span>
                <span className="space-x-2">
                  <button className="btn-ghost btn-sm" onClick={() => hold(g.ids, true)}>Aún no llegamos</button>
                  <button className="btn-ghost btn-sm" onClick={() => hold(g.ids, false)}>Quitar aviso</button>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <input className="input !w-64" placeholder="Buscar por referencia, nombre o teléfono" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar" />
        <select className="input !w-auto" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filtro">
          <option value="open">En curso</option><option value="unpaid">Sin pago completo</option><option value="all">Todos</option>
          {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>

      <div className="space-y-4">
        {shown.length === 0 && <p className="text-ink/50 text-sm">No hay pedidos con ese filtro.</p>}
        {shown.map((o) => (
          <div key={o.id} className="panel space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div><span className="font-serif text-2xl tracking-[.08em]">{o.ref}</span> <span className="text-xs text-ink/50 ml-2">{new Date(o.created_at).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })}</span></div>
              <div className="space-x-2"><Badge tone={o.status === 'cancelled' ? 'bad' : o.status === 'delivered' ? 'ok' : 'nude'}>{STATUS[o.status]}</Badge><Badge tone={PAY[o.payment_status][1]}>{PAY[o.payment_status][0]}</Badge><Badge>{o.payment_method === 'cash' ? 'Efectivo' : 'Transferencia'}</Badge></div>
            </div>
            <div className="grid md:grid-cols-3 gap-4 text-sm">
              <div><p className="label">Cliente</p>{o.customer_name}<br /><a className="text-rose underline underline-offset-4" target="_blank" rel="noreferrer" href={waLink(o.phone, `Hola ${o.customer_name}, te escribimos de GJ Joli sobre tu pedido ${o.ref}.`)}>{o.phone}</a></div>
              <div><p className="label">Entrega</p>
                {o.delivery_type === 'zone' ? <>{o.zones?.name}<br /><span className="capitalize">{fmtDate(o.delivery_date)}</span> · {hhmm(o.delivery_time)}{o.arrival_hold && <><br /><Badge tone="warn">Aún no llegamos</Badge></>}</> : <>{o.region_name}<br /><span className="whitespace-pre-line text-ink/70">{o.address}</span>{o.tracking && <><br />Guía: {o.tracking}</>}</>}
              </div>
              <div><p className="label">Piezas</p>{o.order_items.map((i) => <div key={i.id}>{i.qty} × {i.name}</div>)}
                <div className="mt-1 text-ink/60">{o.discount > 0 && `Desc. ${money(o.discount)} · `}{o.shipping_cost > 0 && `Envío ${money(o.shipping_cost)} · `}<strong className="font-medium text-ink">Total {money(o.total)}</strong></div></div>
            </div>
            {o.status !== 'cancelled' && (
              <div className="flex flex-wrap gap-2 pt-1">
                {o.payment_status !== 'paid' && <button className="btn btn-sm" onClick={() => markPaid(o)}>Marcar pago completo</button>}
                {o.payment_status === 'paid' && o.status !== 'delivered' && <button className="btn-ghost btn-sm" onClick={() => patch(o.id, { payment_status: 'pending', paid_at: null })}>Quitar pago</button>}
                {o.proof_url && <button className="btn-ghost btn-sm" onClick={() => proof(o)}>Ver comprobante</button>}
                {o.status === 'new' && <button className="btn-ghost btn-sm" onClick={() => patch(o.id, { status: 'confirmed' })}>Confirmar</button>}
                {o.delivery_type === 'shipping' && ['new', 'confirmed', 'shipped'].includes(o.status) && <button className="btn-ghost btn-sm" onClick={() => ship(o)}>{o.status === 'shipped' ? 'Editar guía' : 'Marcar enviado'}</button>}
                {o.delivery_type === 'zone' && o.status !== 'delivered' && <button className="btn-ghost btn-sm" onClick={() => patch(o.id, { arrival_hold: !o.arrival_hold })}>{o.arrival_hold ? 'Quitar aviso' : 'Aún no llegamos'}</button>}
                {o.status !== 'delivered' && <button className="btn-ghost btn-sm" onClick={() => deliver(o)}>Marcar entregado</button>}
                {o.status !== 'delivered' && <button className="btn-ghost btn-sm !border-red-300 !text-red-700 hover:!bg-red-700 hover:!text-white" onClick={() => cancel(o)}>Cancelar</button>}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
