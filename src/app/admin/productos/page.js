'use client';
import { useEffect, useState } from 'react';
import { sb } from '@/lib/supabase';
import { useAdmin } from '@/lib/admin';
import { uploadFiles } from '@/lib/upload';
import { money, finalPrice, slugify } from '@/lib/format';
import { Field, Badge, Loading } from '@/components/AdminUI';

const blank = { name: '', slug: '', color: '', description: '', price: '', cost: '', discount_percent: 0, active: true, images: [], frames: [], video_url: '', initial_stock: 0 };

export default function Productos() {
  const { branch } = useAdmin();
  const [list, setList] = useState(null);
  const [form, setForm] = useState(null);
  const [stockFor, setStockFor] = useState(null);
  const [mv, setMv] = useState({ kind: 'in', qty: 1, unit_cost: '', reason: '' });
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState([]);

  const load = async () => {
    const { data } = await sb().from('products').select('*').eq('branch_id', branch.id).order('created_at');
    setList(data || []);
  };
  useEffect(() => { setList(null); setForm(null); setStockFor(null); load(); }, [branch.id]);

  const up = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const upload = async (field, files, folder) => {
    if (!files?.length) return;
    setBusy(true); setMsg('Subiendo archivos…');
    try {
      const urls = await uploadFiles('products', `${branch.slug}/${folder}`, files);
      setForm((f) => ({ ...f, [field]: field === 'video_url' ? urls[0] : [...f[field], ...urls] }));
      setMsg('Archivos subidos. Guarda el producto para publicarlos.');
    } catch (e) { setMsg('Error al subir: ' + e.message); }
    setBusy(false);
  };

  const save = async () => {
    if (!form.name.trim()) return setMsg('Escribe el nombre.');
    setBusy(true); setMsg('');
    const row = {
      branch_id: branch.id, name: form.name.trim(), slug: slugify(form.slug || form.name), color: form.color, description: form.description,
      price: Number(form.price) || 0, cost: Number(form.cost) || 0, discount_percent: Number(form.discount_percent) || 0,
      active: form.active, images: form.images, frames: form.frames, video_url: form.video_url || null,
    };
    let err;
    if (form.id) ({ error: err } = await sb().from('products').update(row).eq('id', form.id));
    else {
      const { data, error } = await sb().from('products').insert(row).select().single();
      err = error;
      if (!err && Number(form.initial_stock) > 0)
        ({ error: err } = await sb().from('stock_movements').insert({ branch_id: branch.id, product_id: data.id, kind: 'in', qty: Number(form.initial_stock), unit_cost: row.cost, reason: 'Inventario inicial' }));
    }
    setBusy(false);
    if (err) return setMsg(err.code === '23505' ? 'Ya existe un producto con ese enlace (slug).' : err.message);
    setForm(null); setMsg(''); load();
  };

  const openStock = async (p) => {
    setStockFor(p); setMv({ kind: 'in', qty: 1, unit_cost: p.cost, reason: '' }); setMsg('');
    const { data } = await sb().from('stock_movements').select('*').eq('product_id', p.id).order('created_at', { ascending: false }).limit(8);
    setHistory(data || []);
  };
  const saveMove = async () => {
    if (!(Number(mv.qty) > 0)) return setMsg('La cantidad debe ser mayor a 0.');
    setBusy(true); setMsg('');
    const { error } = await sb().from('stock_movements').insert({
      branch_id: branch.id, product_id: stockFor.id, kind: mv.kind, qty: Number(mv.qty),
      unit_cost: mv.kind === 'in' && mv.unit_cost !== '' ? Number(mv.unit_cost) : null, reason: mv.reason || (mv.kind === 'in' ? 'Alta de stock' : 'Baja de stock'),
    });
    setBusy(false);
    if (error) return setMsg(error.message.includes('stock_check') ? 'No hay suficientes piezas para esa baja.' : error.message);
    await load();
    const { data } = await sb().from('products').select('*').eq('id', stockFor.id).single();
    openStock(data);
  };
  const quickDiscount = async (p) => {
    const v = prompt(`Descuento (%) para ${p.name}. Usa 0 para quitarlo:`, p.discount_percent);
    if (v === null) return;
    const n = Math.min(100, Math.max(0, Number(v) || 0));
    await sb().from('products').update({ discount_percent: n }).eq('id', p.id);
    load();
  };

  if (!list) return <Loading />;
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl">Productos y stock</h1>
        {!form && <button className="btn" onClick={() => { setForm({ ...blank }); setStockFor(null); }}>Nuevo producto</button>}
      </div>

      {form && (
        <div className="panel space-y-4">
          <h2 className="text-2xl">{form.id ? 'Editar producto' : 'Nuevo producto'}</h2>
          <div className="grid md:grid-cols-3 gap-4">
            <Field label="Nombre"><input className="input" value={form.name} onChange={(e) => up('name', e.target.value)} /></Field>
            <Field label="Enlace (slug)"><input className="input" placeholder={slugify(form.name) || 'se genera solo'} value={form.slug} onChange={(e) => up('slug', e.target.value)} /></Field>
            <Field label="Color"><input className="input" value={form.color} onChange={(e) => up('color', e.target.value)} /></Field>
            <Field label="Precio de venta"><input type="number" min="0" step="0.01" className="input" value={form.price} onChange={(e) => up('price', e.target.value)} /></Field>
            <Field label="Costo por pieza"><input type="number" min="0" step="0.01" className="input" value={form.cost} onChange={(e) => up('cost', e.target.value)} /></Field>
            <Field label="Descuento (%)"><input type="number" min="0" max="100" className="input" value={form.discount_percent} onChange={(e) => up('discount_percent', e.target.value)} /></Field>
            {!form.id && <Field label="Piezas iniciales"><input type="number" min="0" className="input" value={form.initial_stock} onChange={(e) => up('initial_stock', e.target.value)} /></Field>}
            <label className="flex items-center gap-2 mt-6 text-sm"><input type="checkbox" checked={form.active} onChange={(e) => up('active', e.target.checked)} /> Visible en la tienda</label>
          </div>
          <Field label="Descripción"><textarea rows={3} className="input" value={form.description} onChange={(e) => up('description', e.target.value)} /></Field>

          <div>
            <p className="label">Fotos (la primera es la portada)</p>
            <div className="flex flex-wrap gap-2 mb-2">
              {form.images.map((src, i) => (
                <div key={src} className="relative"><img src={src} alt="" className="w-20 h-20 object-cover" />
                  <button className="absolute -top-2 -right-2 bg-ink text-white w-5 h-5 text-xs rounded-full" onClick={() => up('images', form.images.filter((_, k) => k !== i))} aria-label="Quitar foto">×</button></div>
              ))}
            </div>
            <input type="file" accept="image/*" multiple onChange={(e) => upload('images', e.target.files, 'fotos')} />
          </div>
          <div>
            <p className="label">Vista 360°: sube los cuadros en orden (01, 02, 03…). Se ordenan por nombre.</p>
            <p className="text-sm text-ink/60 mb-2">{form.frames.length} cuadros cargados {form.frames.length > 0 && <button className="text-rose underline ml-2" onClick={() => up('frames', [])}>Vaciar</button>}</p>
            <input type="file" accept="image/*" multiple onChange={(e) => upload('frames', e.target.files, '360')} />
          </div>
          <div>
            <p className="label">Video (MP4 o WebM, máx. 50 MB) o pega un enlace directo</p>
            <input className="input mb-2" placeholder="https://…" value={form.video_url || ''} onChange={(e) => up('video_url', e.target.value)} />
            <input type="file" accept="video/mp4,video/webm" onChange={(e) => upload('video_url', e.target.files, 'video')} />
          </div>
          {msg && <p className="text-sm text-rose" role="status">{msg}</p>}
          <div className="flex gap-3">
            <button className="btn" disabled={busy} onClick={save}>Guardar producto</button>
            <button className="btn-ghost" onClick={() => { setForm(null); setMsg(''); }}>Cancelar</button>
          </div>
        </div>
      )}

      {stockFor && (
        <div className="panel space-y-4 border-gold">
          <div className="flex justify-between"><h2 className="text-2xl">Stock · {stockFor.name}</h2><button className="text-sm text-ink/50" onClick={() => setStockFor(null)}>Cerrar</button></div>
          <p className="text-sm">Existencia actual: <strong className="font-medium">{stockFor.stock}</strong> · Costo promedio: <strong className="font-medium">{money(stockFor.cost)}</strong></p>
          <div className="grid md:grid-cols-4 gap-3">
            <Field label="Movimiento"><select className="input" value={mv.kind} onChange={(e) => setMv({ ...mv, kind: e.target.value })}><option value="in">Alta (entra producto)</option><option value="out">Baja (sale producto)</option></select></Field>
            <Field label="Cantidad"><input type="number" min="1" className="input" value={mv.qty} onChange={(e) => setMv({ ...mv, qty: e.target.value })} /></Field>
            {mv.kind === 'in' && <Field label="Costo por pieza"><input type="number" min="0" step="0.01" className="input" value={mv.unit_cost} onChange={(e) => setMv({ ...mv, unit_cost: e.target.value })} /></Field>}
            <Field label="Motivo"><input className="input" placeholder={mv.kind === 'in' ? 'Compra a proveedor' : 'Merma, obsequio, venta directa…'} value={mv.reason} onChange={(e) => setMv({ ...mv, reason: e.target.value })} /></Field>
          </div>
          {msg && <p className="text-sm text-red-700" role="alert">{msg}</p>}
          <button className="btn" disabled={busy} onClick={saveMove}>Registrar movimiento</button>
          <ul className="text-sm divide-y divide-nude/40">
            {history.map((h) => <li key={h.id} className="py-1.5 flex justify-between"><span>{new Date(h.created_at).toLocaleDateString('es-MX')} · {h.reason}</span><span className={h.kind === 'in' ? 'text-green-700' : 'text-red-700'}>{h.kind === 'in' ? '+' : '−'}{h.qty}</span></li>)}
          </ul>
        </div>
      )}

      <div className="panel overflow-x-auto !p-0">
        <table className="w-full min-w-[720px]">
          <thead><tr><th className="th">Producto</th><th className="th">Precio</th><th className="th">Costo</th><th className="th">Stock</th><th className="th">Estado</th><th className="th"></th></tr></thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.id}>
                <td className="td"><div className="flex items-center gap-3"><img src={p.images?.[0]} alt="" className="w-10 h-10 object-cover bg-blush" /><div>{p.name}<div className="text-xs text-ink/50">{p.color}</div></div></div></td>
                <td className="td">{Number(p.discount_percent) > 0 ? <><s className="text-ink/40">{money(p.price)}</s> {money(finalPrice(p))} <Badge tone="warn">-{Number(p.discount_percent)}%</Badge></> : money(p.price)}</td>
                <td className="td">{money(p.cost)}</td>
                <td className="td"><Badge tone={p.stock === 0 ? 'bad' : p.stock <= 2 ? 'warn' : 'ok'}>{p.stock} pz</Badge></td>
                <td className="td">{p.active ? 'Visible' : <Badge>Oculto</Badge>}</td>
                <td className="td whitespace-nowrap space-x-2">
                  <button className="btn-ghost btn-sm" onClick={() => openStock(p)}>Stock</button>
                  <button className="btn-ghost btn-sm" onClick={() => quickDiscount(p)}>Descuento</button>
                  <button className="btn-ghost btn-sm" onClick={() => { setForm({ ...p, video_url: p.video_url || '' }); setStockFor(null); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Editar</button>
                </td>
              </tr>
            ))}
            {list.length === 0 && <tr><td className="td text-ink/50" colSpan={6}>Aún no hay productos. Crea el primero.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
