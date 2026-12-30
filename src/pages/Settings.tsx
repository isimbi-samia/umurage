import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, ChevronRight, Globe, Loader2, Lock, LogOut, Monitor, Moon, Palette, Settings as Gear, ShieldCheck, Sun } from 'lucide-react';
import { toast } from 'sonner';
import { NotifySettings, useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { LANGUAGES } from '@/components/layout/TopBar';
import { Avatar } from '@/components/common/Avatar';
import { Field, Strength } from '@/components/common/Field';
import { GlideBox } from '@/components/common/Glide';
import { Confirm, PageHeader, Toggle } from '@/components/common/Page';
import { Look, setLook, useLook } from '@/lib/theme';
import { cn } from '@/lib/utils';

const Card: React.FC<{ icon: React.ElementType; title: string; children: React.ReactNode }> = ({ icon: I, title, children }) => <section className="umurage-card p-5 sm:p-6"><h2 className="mb-4 flex items-center gap-2.5 font-semibold"><I size={18} className="text-umurage-gold" /> {title}</h2>{children}</section>;
const Line: React.FC<{ title: string; text: string; children: React.ReactNode }> = ({ title, text, children }) => <div className="flex items-center justify-between gap-4 py-2.5"><div><p className="text-sm font-medium">{title}</p><p className="text-xs text-umurage-subtle">{text}</p></div>{children}</div>;
const NOTICES: { key: keyof NotifySettings; title: string; text: string }[] = [
  { key: 'likes', title: 'Likes', text: 'When someone likes your post' }, { key: 'comments', title: 'Comments and replies', text: 'On your posts and discussions' }, { key: 'follows', title: 'New followers', text: 'When someone follows you' },
  { key: 'new_posts', title: 'Posts from people you follow', text: 'When they share something new' }, { key: 'events', title: 'Your events', text: 'When someone says they are coming' }, { key: 'invites', title: 'Invitations', text: 'When someone invites you to a discussion' },
];

const Settings: React.FC = () => {
  const { user, logout, updateProfile, changePassword } = useAuth(); const { lang, setLang, t } = useLanguage(); const { choice } = useLook(); const u = user!;
  const [old, setOld] = useState(''), [pw, setPw] = useState(''), [again, setAgain] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState(''), [out, setOut] = useState(false), [saving, setSaving] = useState('');
  const flip = async (key: string, v: object) => { setSaving(key); try { await updateProfile(v, true); } catch (e) { toast.error((e as Error).message); } setSaving(''); };
  const save = async (e: React.FormEvent) => { e.preventDefault(); if (pw !== again) { setError('The two new passwords are different.'); return; } setBusy(true); setError(''); try { toast.success(await changePassword(old, pw)); setOld(''); setPw(''); setAgain(''); } catch (x) { setError((x as Error).message); } setBusy(false); };
  return (
    <div className="animate-fade-in mx-auto max-w-2xl space-y-5">
      <PageHeader icon={<Gear size={24} />} title={t('nav.settings')} className="!mb-0" />
      <Link to="/profile/edit" className="umurage-card card-link flex items-center gap-4 p-4 sm:p-5"><Avatar src={u.avatarUrl} name={u.name} size={56} /><span className="min-w-0 flex-1"><span className="block truncate font-semibold">{u.name}</span><span className="block truncate text-sm text-umurage-muted">{u.email}</span></span><span className="hidden text-sm font-medium text-umurage-gold sm:block">Edit profile</span><ChevronRight size={18} className="text-umurage-subtle" /></Link>
      <Card icon={Palette} title="Look">
        <GlideBox role="radiogroup" aria-label="Look" highlight="rounded-xl bg-umurage-strong" className="grid grid-cols-3 gap-1 rounded-2xl border border-umurage-border bg-umurage-surface p-1">
          {([['dark', 'Dark', Moon], ['light', 'Light', Sun], ['auto', 'Automatic', Monitor]] as [Look, string, React.ElementType][]).map(([k, label, I]) => <button key={k} role="radio" aria-checked={choice === k} data-on={choice === k} onClick={e => setLook(k, e.currentTarget)} className={cn('flex min-h-[44px] items-center justify-center gap-2 rounded-xl text-sm font-medium transition-colors duration-300', choice === k ? 'text-umurage-ongold' : 'text-umurage-muted hover:text-umurage-cream')}><I size={16} /> {label}</button>)}
        </GlideBox>
      </Card>
      <Card icon={Globe} title={t('settings.language')}>
        <GlideBox role="radiogroup" aria-label="Language" highlight="rounded-xl bg-umurage-strong" className="grid grid-cols-2 gap-1 rounded-2xl border border-umurage-border bg-umurage-surface p-1 sm:grid-cols-4">
          {LANGUAGES.map(l => <button key={l.code} role="radio" aria-checked={lang === l.code} data-on={lang === l.code} onClick={() => setLang(l.code)} className={cn('min-h-[44px] rounded-xl text-sm font-medium transition-colors duration-300', lang === l.code ? 'text-umurage-ongold' : 'text-umurage-muted hover:text-umurage-cream')}>{l.name}</button>)}
        </GlideBox>
      </Card>
      <Card icon={Bell} title={t('notif.title')}>{NOTICES.map(n => <Line key={n.key} title={n.title} text={n.text}><Toggle label={n.title} on={u.notify[n.key] !== false} disabled={saving === n.key} onChange={v => flip(n.key, { notify: { [n.key]: v } })} /></Line>)}</Card>
      <Card icon={ShieldCheck} title="Privacy"><Line title="Show when I'm online" text="People you chat with can see when you were last here."><Toggle label="Show when I'm online" on={u.showActivity} disabled={saving === 'act'} onChange={v => flip('act', { showActivity: v })} /></Line></Card>
      <Card icon={Lock} title="Password">
        <form onSubmit={save} className="space-y-4"><input type="text" name="username" autoComplete="username" value={u.email} readOnly hidden /><Field label="Current password" type="password" value={old} onChange={setOld} autoComplete="current-password" required /><div><Field label="New password" type="password" value={pw} onChange={setPw} autoComplete="new-password" required minLength={8} /><Strength value={pw} /></div><Field label="New password again" type="password" value={again} onChange={setAgain} autoComplete="new-password" required />
          {error && <p role="alert" className="text-sm text-red-400">{error}</p>}<div className="flex flex-wrap items-center justify-between gap-3"><Link to="/forgot-password" className="text-sm text-umurage-gold hover:underline">Forgot it?</Link><button className="btn-gold" disabled={busy || !old || pw.length < 8 || !again}>{busy && <Loader2 size={16} className="animate-spin" />} Change password</button></div></form>
      </Card>
      <div className="flex flex-wrap gap-2 pb-4"><button className="btn-outline-gold" onClick={() => logout()}><LogOut size={16} /> {t('auth.logout')}</button><button className="btn-quiet" onClick={() => setOut(true)}>Sign out on every device</button></div>
      {out && <Confirm title="Sign out on every device?" text="You'll need your password to sign in again, here too." yes="Sign out" onClose={() => setOut(false)} onYes={() => logout(true)} />}
    </div>
  );
};
export default Settings;
