import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Field } from '@/components/common/Field';

const LoginForm: React.FC<{ onLeave?: () => void }> = ({ onLeave }) => {
  const { loginWithPassword } = useAuth(); const [who, setWho] = useState(''), [pw, setPw] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const go = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); setError(''); try { await loginWithPassword(who.trim(), pw); } catch (x) { setError((x as Error).message); setBusy(false); } };
  return (
    <form onSubmit={go} className="space-y-4">
      <Field label="Email, username or phone number" value={who} onChange={setWho} autoComplete="username" autoCapitalize="none" spellCheck={false} required autoFocus />
      <div><Field label="Password" type="password" value={pw} onChange={setPw} autoComplete="current-password" required /><div className="mt-1.5 text-right"><Link to="/forgot-password" onClick={onLeave} className="text-xs font-medium text-umurage-gold hover:underline">Forgot your password?</Link></div></div>
      {error && <p role="alert" className="rounded-xl border border-red-500/40 bg-red-900/15 px-3.5 py-2.5 text-sm text-red-400">{error}</p>}
      <button className="btn-gold w-full !min-h-[46px]" disabled={busy || !who.trim() || !pw}>{busy ? <><Loader2 size={17} className="animate-spin" /> Signing in</> : 'Sign in'}</button>
    </form>
  );
};
export default LoginForm;
