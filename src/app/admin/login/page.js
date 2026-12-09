'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { sb } from '@/lib/supabase';

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const go = async (e) => {
    e.preventDefault();
    setBusy(true); setErr('');
    const { error } = await sb().auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) return setErr('Correo o contraseña incorrectos.');
    router.replace('/admin');
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-5">
      <form onSubmit={go} className="panel w-full max-w-sm space-y-4">
        <p className="wordmark font-serif text-3xl tracking-[.28em] text-center">GJ JOLI</p>
        <p className="font-script text-2xl text-gold text-center -mt-2">panel de administración</p>
        <div><label className="label" htmlFor="e">Correo</label><input id="e" type="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" /></div>
        <div><label className="label" htmlFor="pw">Contraseña</label><input id="pw" type="password" required className="input" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" /></div>
        {err && <p className="text-sm text-red-700" role="alert">{err}</p>}
        <button className="btn w-full" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
      </form>
    </div>
  );
}
