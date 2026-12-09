'use client';
import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { sb } from '@/lib/supabase';
import { AdminCtx } from '@/lib/admin';

const NAV = [
  ['/admin', 'Resumen'],
  ['/admin/pedidos', 'Pedidos'],
  ['/admin/productos', 'Productos y stock'],
  ['/admin/zonas', 'Zonas y envíos'],
  ['/admin/finanzas', 'Finanzas'],
  ['/admin/ajustes', 'Ajustes'],
];

export default function AdminLayout({ children }) {
  const path = usePathname();
  const router = useRouter();
  const [session, setSession] = useState(undefined);
  const [branches, setBranches] = useState([]);
  const [bid, setBid] = useState('');

  useEffect(() => {
    sb().auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = sb().auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session === undefined) return;
    if (!session && path !== '/admin/login') router.replace('/admin/login');
  }, [session, path, router]);

  const reloadBranches = async () => {
    const { data } = await sb().from('branches').select('*').order('created_at');
    setBranches(data || []);
    const saved = localStorage.getItem('gj_branch');
    setBid((cur) => (data?.find((b) => b.id === (cur || saved)) ? cur || saved : data?.[0]?.id || ''));
  };
  useEffect(() => { if (session) reloadBranches(); }, [session]);

  const pick = (id) => { setBid(id); localStorage.setItem('gj_branch', id); };

  if (path === '/admin/login') return <div className="min-h-screen bg-blush">{children}</div>;
  if (!session) return <p className="p-10 text-center text-ink/50">Verificando acceso…</p>;

  const branch = branches.find((b) => b.id === bid);
  return (
    <AdminCtx.Provider value={{ branch, branches, pick, reloadBranches }}>
      <div className="min-h-screen bg-blush">
        <header className="bg-white border-b border-nude/70">
          <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
            <Link href="/admin" className="wordmark font-serif text-xl tracking-[.25em]">GJ JOLI</Link>
            <div className="flex items-center gap-3 text-sm">
              <label className="flex items-center gap-2"><span className="text-rose hidden sm:inline">Sucursal</span>
                <select className="input !py-1.5 !w-auto" value={bid} onChange={(e) => pick(e.target.value)}>
                  {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </label>
              <Link href="/" target="_blank" className="text-rose underline underline-offset-4 hidden sm:inline">Ver tienda</Link>
              <button className="text-ink/60 hover:text-rose" onClick={() => sb().auth.signOut()}>Salir</button>
            </div>
          </div>
          <nav className="max-w-7xl mx-auto px-4 flex gap-1 overflow-x-auto" aria-label="Panel">
            {NAV.map(([href, label]) => {
              const on = href === '/admin' ? path === href : path.startsWith(href);
              return <Link key={href} href={href} className={`px-3 py-2.5 text-sm whitespace-nowrap border-b-2 ${on ? 'border-gold text-ink' : 'border-transparent text-ink/60 hover:text-ink'}`}>{label}</Link>;
            })}
          </nav>
        </header>
        <main className="max-w-7xl mx-auto px-4 py-6">{branch ? children : <p className="text-ink/50 text-sm">Cargando sucursal…</p>}</main>
      </div>
    </AdminCtx.Provider>
  );
}
