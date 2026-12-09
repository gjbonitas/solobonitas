'use client';
import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { sb } from '@/lib/supabase';
import { useAdmin } from '@/lib/admin';
import { money, DAYS, hhmm } from '@/lib/format';
import { Field, Badge, Loading } from '@/components/AdminUI';

const ZoneMap = dynamic(() => import('@/components/ZoneMap'), { ssr: false, loading: () => <div className="h-80 bg-blush" /> });
const blank = { name: '', address: '', lat: 18.9186, lng: -99.2343, active: true };

export default function Zonas() {
  const { branch } = useAdmin();
  const [zones, setZones] = useState(null);
  const [regions, setRegions] = useState([]);
  const [form, setForm] = useState(null);
  const [slot, setSlot] = useState({ weekday: 1, start_time: '17:00', end_time: '19:00' });
  const [reg, setReg] = useState({ name: '', price: '' });
  const [msg, setMsg] = useState('');

  const load = async () => {
    const [z, r] = await Promise.all([
      sb().from('zones').select('*, zone_slots(*)').eq('branch_id', branch.id).order('created_at'),
      sb().from('shipping_regions').select('*').eq('branch_id', branch.id).order('name'),
    ]);
    setZones(z.data || []); setRegions(r.data || []);
    setForm((f) => (f?.id ? (z.data || []).find((x) => x.id === f.id) || null : f));
  };
  useEffect(() => { setZones(null); setForm(null); load(); }, [branch.id]);

  const run = async (p) => { setMsg(''); const { error } = await p; if (error) setMsg(error.message.includes('violates foreign key') ? 'Tiene pedidos ligados. Mejor desactívala.' : error.message); await load(); };
  const saveZone = async () => {
    if (!form.name.trim()) return setMsg('Escribe el nombre del punto.');
    const row = { branch_id: branch.id, name: form.name.trim(), address: form.address, lat: Number(form.lat), lng: Number(form.lng), active: form.active };
    if (form.id) await run(sb().from('zones').update(row).eq('id', form.id));
    else { const { data, error } = await sb().from('zones').insert(row).select().single(); if (error) setMsg(error.message); else { await load(); setForm({ ...data, zone_slots: [] }); } }
  };
  const addSlot = () => run(sb().from('zone_slots').insert({ zone_id: form.id, weekday: Number(slot.weekday), start_time: slot.start_time, end_time: slot.end_time }));

  if (!zones) return <Loading />;
  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl">Zonas y envíos</h1>
        <button className="btn" onClick={() => { setForm({ ...blank }); setMsg(''); }}>Nuevo punto de entrega</button>
      </div>
      {msg && <p className="text-sm text-red-700" role="alert">{msg}</p>}

      <div className="grid lg:grid-cols-[1fr_1.2fr] gap-6 items-start">
        <div className="panel !p-0 overflow-x-auto">
          <table className="w-full">
            <thead><tr><th className="th">Punto</th><th className="th">Horarios</th><th className="th"></th></tr></thead>
            <tbody>
              {zones.map((z) => (
                <tr key={z.id}>
                  <td className="td">{z.name}{!z.active && <> <Badge>Oculto</Badge></>}<div className="text-xs text-ink/50">{z.address}</div></td>
                  <td className="td text-xs">{z.zone_slots.length ? z.zone_slots.map((s) => <div key={s.id}>{DAYS[s.weekday]} {hhmm(s.start_time)}–{hhmm(s.end_time)}</div>) : <span className="text-amber-700">Sin horarios (no se muestra)</span>}</td>
                  <td className="td whitespace-nowrap"><button className="btn-ghost btn-sm" onClick={() => { setForm(z); setMsg(''); }}>Editar</button></td>
                </tr>
              ))}
              {zones.length === 0 && <tr><td className="td text-ink/50" colSpan={3}>Aún no hay puntos de entrega.</td></tr>}
            </tbody>
          </table>
        </div>

        {form && (
          <div className="panel space-y-4">
            <h2 className="text-2xl">{form.id ? 'Editar punto' : 'Nuevo punto'}</h2>
            <Field label="Nombre"><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Indicaciones para llegar"><input className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field>
            <p className="text-sm text-ink/60">Haz clic en el mapa para colocar el punto.</p>
            <ZoneMap zones={[]} pick={{ lat: Number(form.lat), lng: Number(form.lng) }} onPick={(lat, lng) => setForm({ ...form, lat, lng })} height={280} />
            <div className="grid grid-cols-2 gap-3">
              <Field label="Latitud"><input className="input" value={form.lat} onChange={(e) => setForm({ ...form, lat: e.target.value })} /></Field>
              <Field label="Longitud"><input className="input" value={form.lng} onChange={(e) => setForm({ ...form, lng: e.target.value })} /></Field>
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Visible en la tienda</label>
            <div className="flex gap-3">
              <button className="btn" onClick={saveZone}>Guardar punto</button>
              {form.id && <button className="btn-ghost !border-red-300 !text-red-700" onClick={() => { if (confirm('¿Eliminar este punto?')) run(sb().from('zones').delete().eq('id', form.id)).then(() => setForm(null)); }}>Eliminar</button>}
              <button className="btn-ghost" onClick={() => setForm(null)}>Cerrar</button>
            </div>

            {form.id && (
              <div className="border-t border-nude pt-4 space-y-3">
                <h3 className="text-xl">Días y horarios de entrega</h3>
                <ul className="text-sm divide-y divide-nude/40">
                  {(form.zone_slots || []).map((s) => (
                    <li key={s.id} className="py-2 flex justify-between items-center">
                      <span>{DAYS[s.weekday]} · {hhmm(s.start_time)} a {hhmm(s.end_time)} {!s.active && <Badge>Pausado</Badge>}</span>
                      <span className="space-x-3">
                        <button className="text-rose underline" onClick={() => run(sb().from('zone_slots').update({ active: !s.active }).eq('id', s.id))}>{s.active ? 'Pausar' : 'Activar'}</button>
                        <button className="text-red-700 underline" onClick={() => run(sb().from('zone_slots').delete().eq('id', s.id))}>Quitar</button>
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="grid grid-cols-4 gap-2 items-end">
                  <Field label="Día"><select className="input" value={slot.weekday} onChange={(e) => setSlot({ ...slot, weekday: e.target.value })}>{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select></Field>
                  <Field label="Desde"><input type="time" className="input" value={slot.start_time} onChange={(e) => setSlot({ ...slot, start_time: e.target.value })} /></Field>
                  <Field label="Hasta"><input type="time" className="input" value={slot.end_time} onChange={(e) => setSlot({ ...slot, end_time: e.target.value })} /></Field>
                  <button className="btn" onClick={addSlot}>Agregar</button>
                </div>
                <p className="text-xs text-ink/50">La hora “Desde” es cuando el cliente verá el aviso de llegada.</p>
              </div>
            )}
          </div>
        )}
      </div>

      <section className="panel space-y-4">
        <h2 className="text-2xl">Envío por paquetería (tarifa por región)</h2>
        <table className="w-full">
          <thead><tr><th className="th">Región</th><th className="th">Costo de envío</th><th className="th"></th></tr></thead>
          <tbody>
            {regions.map((r) => (
              <tr key={r.id}>
                <td className="td">{r.name} {!r.active && <Badge>Oculta</Badge>}</td>
                <td className="td">{money(r.price)}</td>
                <td className="td space-x-3 whitespace-nowrap">
                  <button className="text-rose underline text-sm" onClick={() => { const v = prompt(`Nuevo costo para ${r.name}:`, r.price); if (v !== null && !isNaN(Number(v))) run(sb().from('shipping_regions').update({ price: Number(v) }).eq('id', r.id)); }}>Cambiar costo</button>
                  <button className="text-rose underline text-sm" onClick={() => run(sb().from('shipping_regions').update({ active: !r.active }).eq('id', r.id))}>{r.active ? 'Ocultar' : 'Mostrar'}</button>
                  <button className="text-red-700 underline text-sm" onClick={() => run(sb().from('shipping_regions').delete().eq('id', r.id))}>Eliminar</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="flex flex-wrap gap-3 items-end">
          <Field label="Nueva región" className="flex-1 min-w-48"><input className="input" value={reg.name} onChange={(e) => setReg({ ...reg, name: e.target.value })} /></Field>
          <Field label="Costo"><input type="number" min="0" className="input" value={reg.price} onChange={(e) => setReg({ ...reg, price: e.target.value })} /></Field>
          <button className="btn" onClick={() => { if (!reg.name.trim()) return; run(sb().from('shipping_regions').insert({ branch_id: branch.id, name: reg.name.trim(), price: Number(reg.price) || 0 })); setReg({ name: '', price: '' }); }}>Agregar región</button>
        </div>
      </section>
    </div>
  );
}
