import { notFound } from 'next/navigation';
import ProductView from '@/components/ProductView';
import { getStore } from '@/lib/supabase';

export const revalidate = 30;

export async function generateMetadata({ params }) {
  const { products } = await getStore();
  const p = products.find((x) => x.slug === params.slug);
  return { title: p ? `${p.name} · GJ Joli` : 'GJ Joli' };
}

export default async function ProductPage({ params }) {
  const { products } = await getStore();
  const p = products.find((x) => x.slug === params.slug);
  if (!p) notFound();
  return <ProductView p={{ id: p.id, slug: p.slug, name: p.name, color: p.color, description: p.description, price: p.price, discount_percent: p.discount_percent, stock: p.stock, images: p.images, frames: p.frames, video_url: p.video_url }} />;
}
