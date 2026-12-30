import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import AuthLayout from '@/components/layout/AuthLayout';
import { Field, Strength } from '@/components/common/Field';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';

const ForgotPassword: React.FC = () => {
  const { sendResetCode, checkResetCode, resetPassword, user } = useAuth(); const go = useNavigate();
  const [step, setStep] = useState<1 | 2 | 3>(1), [who, setWho] = useState(user?.email || ''), [code, setCode] = useState(''), [pw, setPw] = useState(''), [again, setAgain] = useState(''), [note, setNote] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false), [wait, setWait] = useState(0);
  useEffect(() => { if (wait <= 0) return; const i = setTimeout(() => setWait(w => w - 1), 1000); return () => clearTimeout(i); }, [wait]);
  const run = async (f: () => Promise<void>) => { setBusy(true); setError(''); try { await f(); } catch (e) { setError((e as Error).message); } setBusy(false); };
  const ask = () => run(async () => { setNote(await sendResetCode(who.trim())); setCode(''); setStep(2); setWait(60); });
  const check = (c = code) => run(async () => { await checkResetCode(who.trim(), c); setStep(3); });
  const save = () => { if (pw !== again) { setError('The two passwords are different.'); return; } run(async () => { await resetPassword(who.trim(), code, pw); toast.success('Your password is changed. Please sign in.'); go('/login', { replace: true }); }); };
  const main = (label: string, off: boolean) => <button className="btn-gold w-full !min-h-[46px]" disabled={busy || off}>{busy && <Loader2 size={17} className="animate-spin" />}{label}</button>;
  return (
    <AuthLayout title={['Forgot your password?', 'Check your email', 'Choose a new password'][step - 1]} text={step === 1 ? 'We\'ll send a 6-digit code to the email address on your account.' : step === 2 ? note : 'You\'ll be signed out on every device, then you can sign in with it.'} foot={<Link to="/login" className="font-semibold text-umurage-gold hover:underline">Back to sign in</Link>}>
      <form key={step} className="animate-fade-in space-y-5" onSubmit={e => { e.preventDefault(); if (step === 1) ask(); else if (step === 2) check(); else save(); }}>
        {step === 1 && <Field label="Email, username or phone number" value={who} onChange={setWho} autoComplete="username" autoCapitalize="none" required autoFocus />}
        {step === 2 && <div className="flex justify-center"><InputOTP maxLength={6} value={code} onChange={v => setCode(v.replace(/\D/g, ''))} onComplete={(v: string) => check(v)} autoFocus inputMode="numeric" aria-label="6-digit code"><InputOTPGroup className="gap-2">{[0, 1, 2, 3, 4, 5].map(i => <InputOTPSlot key={i} index={i} className="h-14 w-12 rounded-xl border border-umurage-border bg-umurage-surface text-xl font-semibold first:rounded-l-xl last:rounded-r-xl" />)}</InputOTPGroup></InputOTP></div>}
        {step === 3 && <><div><Field label="New password" type="password" value={pw} onChange={setPw} autoComplete="new-password" required minLength={8} autoFocus /><Strength value={pw} /></div><Field label="New password again" type="password" value={again} onChange={setAgain} autoComplete="new-password" required /></>}
        {error && <p role="alert" className="rounded-xl border border-red-500/40 bg-red-900/15 px-3.5 py-2.5 text-sm text-red-400">{error}</p>}
        {main(['Send the code', 'Continue', 'Save the new password'][step - 1], step === 1 ? !who.trim() : step === 2 ? code.length < 6 : pw.length < 8 || !again)}
        {step === 2 && <p className="text-center text-sm text-umurage-muted">No email? Look in Spam, or <button type="button" disabled={wait > 0 || busy} onClick={ask} className="font-semibold text-umurage-gold hover:underline disabled:text-umurage-subtle disabled:no-underline">{wait > 0 ? `send it again in ${wait}s` : 'send it again'}</button></p>}
        {step === 3 && error && /code/i.test(error) && <button type="button" className="btn-quiet w-full" onClick={() => setStep(1)}>Ask for a new code</button>}
      </form>
    </AuthLayout>
  );
};
export default ForgotPassword;
