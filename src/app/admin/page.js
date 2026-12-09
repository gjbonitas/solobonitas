'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { sb } from '@/lib/supabase';
import { useAdmin, inRange } from '@/lib/admin';
import { money } from '@/lib/format';
import { Loading } from '@/components/AdminUI';

const Stat = ({ label, value, hint, strong }) => (
  <div className={`panel ${strong ? 'border-gold' : ''}`}>
    <p className="text-[12px] text-rose">{label}</p>
    <p className="font-serif text-3xl mt-1">{value}</p>
    {hint && <p className="text-xs text-ink/50 mt-1">{hint}</p>}
  </div>
);

export default function Dashboard() {
  const { branch } = useAdmin();
  const [d, setD] = useState(null);
  const [range, setRange] = useState('month');

  useEffect(() => {
    setD(null);
    (async () => {
      const id = branch.id;
      const [o, e, c, m, p] = await Promise.all([
        sb().from('orders').select('id,ref,customer_name,total,subtotal,discount,payment_status,status,created_at,order_items(qty,price,cost)').eq('branch_id', id).order('created_at', { ascending: false }),
        sb().from('expenses').select('amount,created_at').eq('branch_id', id),
        sb().from('capital_movements').select('kind,amount,created_at').eq('branch_id', id),
        sb().from('stock_movements').select('kind,qty,unit_cost,created_at').eq('branch_id', id),
        sb().from('products').select('name,stock,cost,active').eq('branch_id', id),
      ]);
      setD({ orders: o.data || [], expenses: e.data || [], capital: c.data || [], moves: m.data || [], products: p.data || [] });
    })();
  }, [branch.id]);

  if (!d) return <Loading />;
  const live = d.orders.filter((o) => o.status !== 'cancelled');
  const paid = live.filter((o) => o.payment_status === 'paid');
  const sum = (a, f) => a.reduce((n, x) => n + f(x), 0);
  const paidR = paid.filter((o) => inRange(o.created_at, range));
  const revenue = sum(paidR, (o) => Number(o.subtotal) - Number(o.discount));
  const cogs = sum(paidR, (o) => sum(o.order_items, (i) => i.qty * Number(i.cost)));
  const gross = revenue - cogs;
  const expR = sum(d.expenses.filter((x) => inRange(x.created_at, range)), (x) => Number(x.amount));
  const purchasesAll = sum(d.moves.filter((x) => x.kind === 'in'), (x) => x.qty * Number(x.unit_cost || 0));
  const purchasesR = sum(d.moves.filter((x) => x.kind === 'in' && inRange(x.created_at, range)), (x) => x.qty * Number(x.unit_cost || 0));
  const inv = sum(d.products, (p) => p.stock * Number(p.cost));
  const capIn = sum(d.capital.filter((x) => x.kind === 'in'), (x) => Number(x.amount));
  const capOut = sum(d.capital.filter((x) => x.kind === 'out'), (x) => Number(x.amount));
  const revAll = sum(paid, (o) => Number(o.subtotal) - Number(o.discount));
  const expAll = sum(d.expenses, (x) => Number(x.amount));
  const cash = capIn - capOut + revAll - purchasesAll - expAll;
  const pending = live.filter((o) => o.payment_status !== 'paid');
  const sold = sum(paidR, (o) => sum(o.order_items, (i) => i.qty));
  const low = d.products.filter((p) => p.active && p.stock <= 2).sort((a, b) => a.stock - b.stock);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl">Resumen</h1>
        <select className="input !w-auto" value={range} onChange={(e) => setRange(e.target.value)} aria-label="Periodo">
          <option value="month">Este mes</option><option value="30">Últimos 30 días</option><option value="all">Todo</option>
        </select>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label="Ventas cobradas" value={money(revenue)} hint={`${sold} bolsas vendidas, sin envío`} />
        <Stat label="Ganancia bruta" value={money(gross)} hint="Ventas menos costo de las bolsas" />
        <Stat label="Gastos" value={money(expR)} />
        <Stat strong label="Ganancia neta" value={money(gross - expR)} hint="Ganancia bruta menos gastos" />
        <Stat label="Invertido en producto" value={money(purchasesR)} hint="Altas de stock con costo" />
        <Stat label="Inventario a costo" value={money(inv)} hint={`${sum(d.products, (p) => p.stock)} piezas en existencia`} />
        <Stat label="Por cobrar" value={money(sum(pending, (o) => Number(o.total)))} hint={`${pending.length} pedidos sin pago completo`} />
        <Stat strong label="Caja estimada" value={money(cash)} hint="Aportaciones − retiros + ventas − compras − gastos (histórico)" />
      </div>
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="panel">
          <h2 className="text-xl mb-3">Pedidos recientes</h2>
          {d.orders.length === 0 ? <p className="text-sm text-ink/50">Aún no hay pedidos.</p> : (
            <table className="w-full"><tbody>
              {d.orders.slice(0, 6).map((o) => (
                <tr key={o.id}><td className="td"><Link className="text-rose underline underline-offset-4" href="/admin/pedidos">{o.ref}</Link></td><td className="td">{o.customer_name}</td><td className="td text-right">{money(o.total)}</td><td className="td text-ink/60">{o.payment_status === 'paid' ? 'Pagado' : 'Pendiente'}</td></tr>
              ))}
            </tbody></table>
          )}
        </div>
        <div className="panel">
          <h2 className="text-xl mb-3">Poco stock</h2>
          {low.length === 0 ? <p className="text-sm text-ink/50">Todo con existencias.</p> : (
            <ul className="text-sm divide-y divide-nude/40">{low.map((p) => <li key={p.name} className="py-2 flex justify-between"><span>{p.name}</span><span className={p.stock === 0 ? 'text-red-700' : 'text-amber-700'}>{p.stock === 0 ? 'Agotada' : `${p.stock} pz`}</span></li>)}</ul>
          )}
        </div>
      </div>
    </div>
  );
}
