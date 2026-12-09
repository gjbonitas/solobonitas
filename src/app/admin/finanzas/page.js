'use client';
import { useEffect, useState } from 'react';
import { sb } from '@/lib/supabase';
import { useAdmin, inRange } from '@/lib/admin';
import { money } from '@/lib/format';
import { Field, Loading } from '@/components/AdminUI';

const CATS = ['Empaque', 'Transporte y gasolina', 'Publicidad', 'Comisiones', 'Proveedor', 'Otros'];
const today = () => new Date().toISOString().slice(0, 10);

export default function Finanzas() {
  const { branch } = useAdmin();
  const [tab, setTab] = useState('gastos');
  const [range, setRange] = useState('month');
  const [exp, setExp] = useState(null);
  const [cap, setCap] = useState([]);
  const [mov, setMov] = useState([]);
  const [fe, setFe] = useState({ concept: '', category: CATS[0], amount: '', spent_on: today() });
  const [fc, setFc] = useState({ kind: 'in', concept: '', amount: '', moved_on: today() });
  const [err, setErr] = useState('');

  const load = async () => {
    const [e, c, m] = await Promise.all([
      sb().from('expenses').select('*').eq('branch_id', branch.id).order('spent_on', { ascending: false }),
      sb().from('capital_movements').select('*').eq('branch_id', branch.id).order('moved_on', { ascending: false }),
      sb().from('stock_movements').select('*, products(name)').eq('branch_id', branch.id).order('created_at', { ascending: false }).limit(150),
    ]);
    setExp(e.data || []); setCap(c.data || []); setMov(m.data || []);
  };
  useEffect(() => { setExp(null); load(); }, [branch.id]);

  const add = async (table, row) => { setErr(''); const { error } = await sb().from(table).insert({ branch_id: branch.id, ...row }); if (error) setErr(error.message); else load(); return !error; };
  const del = async (table, id) => { if (confirm('¿Eliminar este registro?')) { await sb().from(table).delete().eq('id', id); load(); } };

  if (!exp) return <Loading />;
  const expR = exp.filter((x) => inRange(x.spent_on, range));
  const capR = cap.filter((x) => inRange(x.moved_on, range));
  const sum = (a, f = (x) => x.amount) => a.reduce((n, x) => n + Number(f(x)), 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-3xl">Finanzas</h1>
        <select className="input !w-auto" value={range} onChange={(e) => setRange(e.target.value)} aria-label="Periodo"><option value="month">Este mes</option><option value="30">Últimos 30 días</option><option value="all">Todo</option></select>
      </div>
      <div className="flex gap-2" role="tablist">
        {[['gastos', 'Gastos de la empresa'], ['capital', 'Ingreso y egreso de capital'], ['producto', 'Entradas y salidas de producto']].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`px-4 py-2 text-sm border ${tab === k ? 'bg-ink text-white border-ink' : 'border-nude bg-white hover:border-gold'}`}>{l}</button>
        ))}
      </div>
      {err && <p className="text-sm text-red-700" role="alert">{err}</p>}

      {tab === 'gastos' && (
        <>
          <div className="panel grid md:grid-cols-5 gap-3 items-end">
            <Field label="Concepto" className="md:col-span-2"><input className="input" value={fe.concept} onChange={(e) => setFe({ ...fe, concept: e.target.value })} /></Field>
            <Field label="Categoría"><select className="input" value={fe.category} onChange={(e) => setFe({ ...fe, category: e.target.value })}>{CATS.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="Monto"><input type="number" min="0" step="0.01" className="input" value={fe.amount} onChange={(e) => setFe({ ...fe, amount: e.target.value })} /></Field>
            <Field label="Fecha"><input type="date" className="input" value={fe.spent_on} onChange={(e) => setFe({ ...fe, spent_on: e.target.value })} /></Field>
            <button className="btn md:col-span-5" onClick={async () => { if (!fe.concept.trim() || !(Number(fe.amount) > 0)) return setErr('Escribe concepto y monto.'); if (await add('expenses', { ...fe, amount: Number(fe.amount) })) setFe({ ...fe, concept: '', amount: '' }); }}>Registrar gasto</button>
          </div>
          <p className="text-sm">Total del periodo: <strong className="font-medium">{money(sum(expR))}</strong></p>
          <Table rows={expR} cols={[['Fecha', (r) => r.spent_on], ['Concepto', (r) => r.concept], ['Categoría', (r) => r.category], ['Monto', (r) => money(r.amount)]]} onDel={(r) => del('expenses', r.id)} />
        </>
      )}

      {tab === 'capital' && (
        <>
          <div className="panel grid md:grid-cols-5 gap-3 items-end">
            <Field label="Tipo"><select className="input" value={fc.kind} onChange={(e) => setFc({ ...fc, kind: e.target.value })}><option value="in">Ingreso (aportación)</option><option value="out">Egreso (retiro)</option></select></Field>
            <Field label="Concepto" className="md:col-span-2"><input className="input" value={fc.concept} onChange={(e) => setFc({ ...fc, concept: e.target.value })} /></Field>
            <Field label="Monto"><input type="number" min="0" step="0.01" className="input" value={fc.amount} onChange={(e) => setFc({ ...fc, amount: e.target.value })} /></Field>
            <Field label="Fecha"><input type="date" className="input" value={fc.moved_on} onChange={(e) => setFc({ ...fc, moved_on: e.target.value })} /></Field>
            <button className="btn md:col-span-5" onClick={async () => { if (!fc.concept.trim() || !(Number(fc.amount) > 0)) return setErr('Escribe concepto y monto.'); if (await add('capital_movements', { ...fc, amount: Number(fc.amount) })) setFc({ ...fc, concept: '', amount: '' }); }}>Registrar movimiento de capital</button>
          </div>
          <p className="text-sm">Ingresos: <strong className="font-medium">{money(sum(capR.filter((x) => x.kind === 'in')))}</strong> · Egresos: <strong className="font-medium">{money(sum(capR.filter((x) => x.kind === 'out')))}</strong></p>
          <Table rows={capR} cols={[['Fecha', (r) => r.moved_on], ['Tipo', (r) => (r.kind === 'in' ? 'Ingreso' : 'Egreso')], ['Concepto', (r) => r.concept], ['Monto', (r) => money(r.amount)]]} onDel={(r) => del('capital_movements', r.id)} />
        </>
      )}

      {tab === 'producto' && (
        <>
          <p className="text-sm text-ink/60">Las altas y bajas se registran desde Productos y stock. Las ventas y cancelaciones se anotan solas.</p>
          <Table rows={mov.filter((x) => inRange(x.created_at, range))} cols={[['Fecha', (r) => new Date(r.created_at).toLocaleDateString('es-MX')], ['Producto', (r) => r.products?.name], ['Movimiento', (r) => (r.kind === 'in' ? `Entrada +${r.qty}` : `Salida −${r.qty}`)], ['Costo unit.', (r) => (r.unit_cost != null ? money(r.unit_cost) : '—')], ['Motivo', (r) => r.reason]]} />
        </>
      )}
    </div>
  );
}

function Table({ rows, cols, onDel }) {
  return (
    <div className="panel overflow-x-auto !p-0">
      <table className="w-full min-w-[560px]">
        <thead><tr>{cols.map(([h]) => <th key={h} className="th">{h}</th>)}{onDel && <th className="th" />}</tr></thead>
        <tbody>
          {rows.map((r) => <tr key={r.id}>{cols.map(([h, f]) => <td key={h} className="td">{f(r)}</td>)}{onDel && <td className="td"><button className="text-red-700 underline text-sm" onClick={() => onDel(r)}>Eliminar</button></td>}</tr>)}
          {rows.length === 0 && <tr><td className="td text-ink/50" colSpan={cols.length + 1}>Sin registros en este periodo.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
