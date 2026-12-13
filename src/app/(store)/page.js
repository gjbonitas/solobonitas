import Hero from '@/components/Hero';
import ProductCard from '@/components/ProductCard';
import { getStore } from '@/lib/supabase';

export const revalidate = 30;

export default async function Home() {
  const { products, settings } = await getStore();
  const hero = products.find((p) => p.stock > 0)?.images?.[0] || products[0]?.images?.[0];
  return (
    <>
      <Hero title={settings.hero_title || 'Solo para bonitas.'} subtitle={settings.hero_subtitle || ''} image={hero} />

      <section className="max-w-6xl mx-auto px-5 mt-16 grid md:grid-cols-3 gap-8 text-center">
        {[
          ['Elige tu bolsa', 'Mira cada modelo en fotos, en 360° o en video.'],
          ['Entrega en punto medio', 'Es nuestra forma principal de entrega: acuerda un punto, día y hora para recoger tu bolsa. Puedes pagar al recibirla o por transferencia.'],
          ['¿No puedes ir al punto?', 'También enviamos por paquetería. El envío se paga por adelantado mediante transferencia.'],
        ].map(([t, d]) => (
          <div key={t}>
            <h2 className="text-2xl">{t}</h2>
            <p className="mt-2 text-sm text-ink/65 leading-relaxed max-w-xs mx-auto">{d}</p>
          </div>
        ))}
      </section>

      <section id="coleccion" className="max-w-6xl mx-auto px-5 mt-20 scroll-mt-20">
        <h2 className="text-4xl text-center">La colección</h2>
        <div className="mx-auto mt-4 h-px w-16 bg-gold" />
        {products.length === 0 ? (
          <p className="text-center mt-12 text-ink/60">Estamos preparando la colección. Vuelve muy pronto.</p>
        ) : (
          <div className="mt-12 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-5 gap-y-10">
            {products.map((p) => <ProductCard key={p.id} p={p} />)}
          </div>
        )}
      </section>
    </>
  );
}
