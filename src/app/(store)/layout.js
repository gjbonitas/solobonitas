import StoreShell from '@/components/StoreShell';
import { getStore } from '@/lib/supabase';

export const revalidate = 30;

export default async function StoreLayout({ children }) {
  const { settings } = await getStore();
  return <StoreShell whatsapp={settings.whatsapp}>{children}</StoreShell>;
}
