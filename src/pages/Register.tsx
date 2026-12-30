import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import AuthLayout from '@/components/layout/AuthLayout';
import { Choice, Field, Strength } from '@/components/common/Field';
import { ROLES } from '@/lib/roles';

const Register: React.FC = () => {
  const { registerUser } = useAuth();
  const [f, setF] = useState({ full_name: '', username: '', email: '', phone_number: '', password: '', confirmPassword: '', role: 'community_member', acceptTerms: false });
  const [err, setErr] = useState<{ field?: string; text: string } | null>(null), [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => { setF(o => ({ ...o, [k]: v })); if (err?.field === k) setErr(null); };
  const on = (k: string) => (err?.field === k ? err.text : undefined);
  const go = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr(null);
    const r = await registerUser({ ...f, username: f.username.trim().toLowerCase() });
    if (r.success) toast.success('Welcome to Umurage Hub!'); else { setErr({ field: r.field, text: r.error! }); setBusy(false); }
  };
  const shown = ['full_name', 'username', 'email', 'phone_number', 'password', 'confirmPassword'].includes(err?.field || '');
  return (
    <AuthLayout title="Join Umurage Hub" text="It takes a minute, and you can add a photo and more about you later." foot={<>Already a member? <Link to="/login" className="font-semibold text-umurage-gold hover:underline">Sign in</Link></>}>
      <form onSubmit={go} className="space-y-4" noValidate={false}>
        <Field label="Full name" value={f.full_name} onChange={set('full_name')} autoComplete="name" required maxLength={120} error={on('full_name')} autoFocus />
        <Field label="Username" value={f.username} onChange={v => set('username')(v.replace(/\s+/g, '_'))} autoComplete="username" autoCapitalize="none" spellCheck={false} required maxLength={30} error={on('username')} hint="Letters, numbers, dots or underscores. You can change it later." />
        <Field label="Email" type="email" value={f.email} onChange={set('email')} autoComplete="email" required error={on('email')} />
        <Field label="Phone number (if you want to sign in with it)" type="tel" value={f.phone_number} onChange={set('phone_number')} autoComplete="tel" placeholder="0788 123 456" error={on('phone_number')} />
        <Choice label="I'm here as a" value={f.role} onChange={set('role')} options={ROLES.map(r => ({ value: r.value, label: `${r.label}: ${r.text}` }))} />
        <div><Field label="Password" type="password" value={f.password} onChange={set('password')} autoComplete="new-password" required minLength={8} error={on('password')} /><Strength value={f.password} /></div>
        <Field label="Password again" type="password" value={f.confirmPassword} onChange={set('confirmPassword')} autoComplete="new-password" required error={on('confirmPassword') || (f.confirmPassword && !f.password.startsWith(f.confirmPassword) ? 'The two passwords are different.' : undefined)} />
        <label className="flex cursor-pointer items-start gap-3 text-sm text-umurage-muted"><input type="checkbox" checked={f.acceptTerms} onChange={e => setF(o => ({ ...o, acceptTerms: e.target.checked }))} required className="mt-0.5 h-5 w-5 flex-shrink-0 rounded accent-umurage-gold" /> I agree to the Terms of Service and Privacy Policy</label>
        {err && !shown && <p role="alert" className="rounded-xl border border-red-500/40 bg-red-900/15 px-3.5 py-2.5 text-sm text-red-400">{err.text}</p>}
        <button className="btn-gold w-full !min-h-[46px]" disabled={busy}>{busy ? <><Loader2 size={17} className="animate-spin" /> Creating your account</> : 'Create account'}</button>
      </form>
    </AuthLayout>
  );
};
export default Register;
