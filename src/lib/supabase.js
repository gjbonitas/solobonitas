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

/** Catálogo público de la sucursal. Nunca lanza: si falla devuelve vacío. */
export async function getStore() {
  const empty = { branch: null, products: [], settings: {} };
  try {
    const s = serverClient();
    const { data: branch } = await s.from('branches').select('*').eq('slug', BRANCH_SLUG).maybeSingle();
    if (!branch) return empty;
    const [p, st] = await Promise.all([
      s.from('products').select('*').eq('branch_id', branch.id).eq('active', true).order('created_at'),
      s.from('settings').select('key,value'),
    ]);
    return { branch, products: p.data || [], settings: Object.fromEntries((st.data || []).map((r) => [r.key, r.value])) };
  } catch {
    return empty;
  }
}
