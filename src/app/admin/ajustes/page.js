'use client';
import { useEffect, useState } from 'react';
import { sb } from '@/lib/supabase';
import { useAdmin } from '@/lib/admin';
import { slugify } from '@/lib/format';
import { Field, Badge, Loading } from '@/components/AdminUI';

export default function Ajustes() {
  const { branches, reloadBranches } = useAdmin();
  const [rows, setRows] = useState(null);
  const [coupons, setCoupons] = useState([]);
  const [nc, setNc] = useState({ code: '', percent: 10 });
  const [nb, setNb] = useState({ name: '', slug: '' });
  const [msg, setMsg] = useState('');

  const load = async () => {
    const [s, c] = await Promise.all([sb().from('settings').select('*').order('sort'), sb().from('coupons').select('*').order('code')]);
    setRows(s.data || []); setCoupons(c.data || []);
  };
  useEffect(() => { load(); }, []);

  const saveSettings = async () => {
    setMsg('');
    const { error } = await sb().from('settings').upsert(rows.map(({ key, value, label, sort }) => ({ key, value, label, sort })));
    setMsg(error ? error.message : 'Cambios guardados. La tienda los muestra en menos de un minuto.');
  };
  const addCoupon = async () => {
    if (!nc.code.trim()) return;
    const { error } = await sb().from('coupons').insert({ code: nc.code.trim().toUpperCase(), percent: Number(nc.percent) });
    if (error) setMsg(error.code === '23505' ? 'Ese cupón ya existe.' : error.message); else { setNc({ code: '', percent: 10 }); load(); }
  };
  const addBranch = async () => {
    if (!nb.name.trim()) return;
    const { error } = await sb().from('branches').insert({ name: nb.name.trim(), slug: slugify(nb.slug || nb.name) });
    if (error) setMsg(error.message); else { setNb({ name: '', slug: '' }); reloadBranches(); }
  };

  if (!rows) return <Loading />;
  const phrases = rows.filter((r) => r.key.startsWith('phrase_'));
  const general = rows.filter((r) => !r.key.startsWith('phrase_'));
  const set = (key, value) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, value } : r)));
  const group = (list) => list.map((r) => (
    <Field key={r.key} label={r.label || r.key}>
      {r.value.length > 60 || r.key.startsWith('phrase_') ? <textarea rows={2} className="input" value={r.value} onChange={(e) => set(r.key, e.target.value)} /> : <input className="input" value={r.value} onChange={(e) => set(r.key, e.target.value)} />}
    </Field>
  ));

  return (
    <div className="space-y-8">
      <h1 className="text-3xl">Ajustes</h1>
      {msg && <p className="text-sm text-rose" role="status">{msg}</p>}

      <section className="panel space-y-4">
        <h2 className="text-2xl">Datos de la tienda</h2>
        <div className="grid md:grid-cols-2 gap-4">{group(general)}</div>
      </section>

      <section className="panel space-y-4">
        <div><h2 className="text-2xl">Frases que ve la clienta</h2><p className="text-sm text-ink/60">Cámbialas cuando quieras. Cada una es independiente: pueden ser distintas o idénticas.</p></div>
        <div className="grid md:grid-cols-2 gap-4">{group(phrases)}</div>
      </section>
      <button className="btn" onClick={saveSettings}>Guardar datos y frases</button>

      <section className="panel space-y-4">
        <h2 className="text-2xl">Cupones de descuento</h2>
        <ul className="text-sm divide-y divide-nude/40">
          {coupons.map((c) => (
            <li key={c.id} className="py-2 flex justify-between items-center">
              <span><strong className="font-medium tracking-[.1em]">{c.code}</strong> · {Number(c.percent)}% {!c.active && <Badge>Pausado</Badge>}</span>
              <span className="space-x-3">
                <button className="text-rose underline" onClick={async () => { await sb().from('coupons').update({ active: !c.active }).eq('id', c.id); load(); }}>{c.active ? 'Pausar' : 'Activar'}</button>
                <button className="text-red-700 underline" onClick={async () => { await sb().from('coupons').delete().eq('id', c.id); load(); }}>Eliminar</button>
              </span>
            </li>
          ))}
          {coupons.length === 0 && <li className="py-2 text-ink/50">Aún no hay cupones.</li>}
        </ul>
        <div className="flex flex-wrap gap-3 items-end">
          <Field label="Código"><input className="input" value={nc.code} onChange={(e) => setNc({ ...nc, code: e.target.value.toUpperCase() })} /></Field>
          <Field label="Descuento (%)"><input type="number" min="1" max="100" className="input" value={nc.percent} onChange={(e) => setNc({ ...nc, percent: e.target.value })} /></Field>
          <button className="btn" onClick={addCoupon}>Crear cupón</button>
        </div>
      </section>

      <section className="panel space-y-4">
        <h2 className="text-2xl">Sucursales</h2>
        <ul className="text-sm divide-y divide-nude/40">{branches.map((b) => <li key={b.id} className="py-2">{b.name} <span className="text-ink/50">· {b.slug}</span></li>)}</ul>
        <div className="flex flex-wrap gap-3 items-end">
          <Field label="Nombre"><input className="input" value={nb.name} onChange={(e) => setNb({ ...nb, name: e.target.value })} /></Field>
          <Field label="Slug (opcional)"><input className="input" value={nb.slug} onChange={(e) => setNb({ ...nb, slug: e.target.value })} /></Field>
          <button className="btn" onClick={addBranch}>Abrir sucursal</button>
        </div>
        <p className="text-xs text-ink/50">Cambia de sucursal con el selector de arriba. Cada una tiene su propio stock, zonas, pedidos y finanzas. Para publicar su tienda, despliega con NEXT_PUBLIC_BRANCH_SLUG igual al slug.</p>
      </section>
    </div>
  );
}
