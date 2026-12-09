'use client';
export function Field({ label, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      <span className="label">{label}</span>
      {children}
    </label>
  );
}
export const Badge = ({ tone = 'nude', children }) => (
  <span className={`inline-block text-[11px] px-2 py-0.5 ${tone === 'ok' ? 'bg-green-100 text-green-800' : tone === 'warn' ? 'bg-amber-100 text-amber-800' : tone === 'bad' ? 'bg-red-100 text-red-800' : 'bg-nude/50 text-ink'}`}>{children}</span>
);
export const Loading = () => <p className="text-ink/50 text-sm py-8">Cargando…</p>;
