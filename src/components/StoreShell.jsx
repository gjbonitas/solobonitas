'use client';
import Link from 'next/link';
import { CartProvider, useCart } from '@/lib/cart';
import Splash from './Splash';

function Header() {
  const { count } = useCart();
  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur border-b border-nude/60">
      <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between">
        <Link href="/" className="wordmark font-serif text-2xl tracking-[.28em]" aria-label="GJ Joli, inicio">GJ JOLI</Link>
        <Link href="/carrito" className="text-sm text-ink hover:text-rose transition-colors">
          Mi bolsa <span className="ml-1 inline-block min-w-5 text-center bg-rose text-white text-[11px] rounded-full px-1.5 py-0.5">{count}</span>
        </Link>
      </div>
    </header>
  );
}

export default function StoreShell({ children, whatsapp }) {
  return (
    <CartProvider>
      <Splash />
      <Header />
      <main className="min-h-[70vh]">{children}</main>
      <footer className="mt-24 border-t border-nude/60 py-12 text-center">
        <p className="font-script text-3xl text-gold">solo para bonitas</p>
        <p className="mt-2 text-sm text-ink/60">Todas tienen un lugar aquí.</p>
        {whatsapp && <a className="inline-block mt-4 text-sm text-rose underline underline-offset-4" href={`https://wa.me/${whatsapp.replace(/\D/g, '')}`}>Escríbenos por WhatsApp</a>}
        <p className="mt-6 text-[11px] text-ink/40">© GJ Joli</p>
      </footer>
    </CartProvider>
  );
}
