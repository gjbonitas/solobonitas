import { createClient } from '@supabase/supabase-js';

export const BRANCH_SLUG = process.env.NEXT_PUBLIC_BRANCH_SLUG || 'matriz';
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let browser;
/** Cliente del navegador (mantiene la sesión del admin). */
export function sb() {
  if (!browser) browser = createClient(url, key);
  return browser;
}

/** Cliente para componentes de servidor (sin sesión). */
export function serverClient() {
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function getBranch(client) {
  const { data: branch, error } = await client.from('branches').select('*').eq('slug', BRANCH_SLUG).maybeSingle();
  if (error) throw error;
  if (branch) return branch;

  const { data: activeBranches, error: activeError } = await client.from('branches').select('*').eq('active', true);
  if (activeError) throw activeError;
  if (activeBranches.length === 1) return activeBranches[0];
  if (activeBranches.length > 1) {
    throw new Error(`No se encontró la sucursal configurada "${BRANCH_SLUG}" y hay varias sucursales activas.`);
  }
  return null;
}

export async function getStore() {
  const empty = { branch: null, products: [], settings: {} };
  try {
    const s = serverClient();
    const branch = await getBranch(s);
    if (!branch) return empty;
    const [p, st] = await Promise.all([
      s.from('products').select('*').eq('branch_id', branch.id).eq('active', true).order('created_at'),
      s.from('settings').select('key,value'),
    ]);
    if (p.error) throw p.error;
    if (st.error) throw st.error;
    return { branch, products: p.data || [], settings: Object.fromEntries((st.data || []).map((r) => [r.key, r.value])) };
  } catch (error) {
    console.error('No se pudo cargar el catálogo de la tienda:', error);
    return empty;
  }
}
