import Link from 'next/link';
import { finalPrice, money } from '@/lib/format';

export default function ProductCard({ p }) {
  const sold = p.stock <= 0;
  const off = Number(p.discount_percent) > 0;
  return (
    <Link href={`/producto/${p.slug}`} className="group block">
      <div className="relative aspect-square overflow-hidden bg-blush">
        <img src={p.images?.[0]} alt={p.name} loading="lazy" decoding="async" className={`absolute inset-0 w-full h-full object-cover transition duration-700 ${p.images?.[1] ? 'group-hover:opacity-0' : 'group-hover:scale-105'} ${sold ? 'grayscale opacity-60' : ''}`} />
        {p.images?.[1] && <img src={p.images[1]} alt="" loading="lazy" decoding="async" className="absolute inset-0 w-full h-full object-cover opacity-0 transition duration-700 group-hover:opacity-100" />}
        {off && !sold && <span className="absolute top-3 left-3 bg-gold text-white text-[11px] px-2 py-1">-{Number(p.discount_percent)}%</span>}
        {sold && <span className="absolute top-3 left-3 bg-ink text-white text-[11px] px-2 py-1">Agotada</span>}
      </div>
      <div className="pt-3 text-center">
        <h3 className="text-lg leading-tight">{p.name}</h3>
        <p className="mt-1 text-sm text-rose">
          {off && <span className="line-through text-ink/40 mr-2">{money(p.price)}</span>}
          {money(finalPrice(p))}
        </p>
      </div>
    </Link>
  );
}
