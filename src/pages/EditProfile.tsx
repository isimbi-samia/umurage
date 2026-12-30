import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Camera, Loader2, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { uploadFile } from '@/lib/uploadMedia';
import { ROLES } from '@/lib/roles';
import { Area, Choice, Field } from '@/components/common/Field';
import { Avatar } from '@/components/common/Avatar';
import { PageHeader } from '@/components/common/Page';
import { cn } from '@/lib/utils';

export const INTERESTS = ['History', 'Music', 'Dance', 'Arts', 'Language', 'Traditions', 'Ceremonies', 'Oral heritage', 'Literature', 'Nature', 'Food', 'Crafts'];
const EditProfile: React.FC = () => {
  const { user, updateProfile } = useAuth(); const go = useNavigate(); const u = user!; const pic = useRef<HTMLInputElement>(null);
  const [f, setF] = useState({ full_name: u.name, username: u.username, phone: u.phone || '', bio: u.bio, location: u.location || '', role: ROLES.some(r => r.value === u.role) ? u.role : 'community_member' });
  const [likes, setLikes] = useState(u.interests), [photo, setPhoto] = useState<{ file: File; url: string } | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState('');
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);
  const set = (k: keyof typeof f) => (v: string) => setF(o => ({ ...o, [k]: v }));
  const save = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); setError(''); try { const avatar_url = photo ? await uploadFile(photo.file) : undefined; await updateProfile({ ...f, interests: likes, avatar_url }); go('/profile'); } catch (x) { setError((x as Error).message); setBusy(false); } };
  return (
    <div className="animate-fade-in mx-auto max-w-2xl">
      <Link to="/profile" className="btn-quiet -ml-3 mb-2"><ArrowLeft size={17} /> Your profile</Link>
      <PageHeader icon={<Pencil size={22} />} title="Edit profile" />
      <form onSubmit={save} className="umurage-card space-y-5 p-5 sm:p-6">
        <div className="flex items-center gap-4"><Avatar src={photo?.url || u.avatarUrl} name={f.full_name} size={84} /><div><button type="button" className="btn-outline-gold" onClick={() => pic.current?.click()}><Camera size={16} /> {u.avatarUrl || photo ? 'Change photo' : 'Add a photo'}</button><input ref={pic} type="file" accept="image/*" hidden onChange={e => { const x = e.target.files?.[0]; if (x) setPhoto({ file: x, url: URL.createObjectURL(x) }); }} /></div></div>
        <div className="grid gap-5 sm:grid-cols-2"><Field label="Full name" value={f.full_name} onChange={set('full_name')} required maxLength={120} /><Field label="Username" value={f.username} onChange={v => set('username')(v.toLowerCase().replace(/\s+/g, '_'))} required maxLength={30} autoCapitalize="none" /></div>
        <Area label="About you" value={f.bio} onChange={set('bio')} maxLength={1000} placeholder="Where you're from, what you know, what you love" />
        <div className="grid gap-5 sm:grid-cols-2"><Field label="Where you live" value={f.location} onChange={set('location')} maxLength={160} placeholder="Huye, Southern Province" hint="Shown on your profile." /><Field label="Phone number" type="tel" value={f.phone} onChange={set('phone')} hint="Never shown. You can sign in with it." /></div>
        <Choice label="I'm here as a" value={f.role} onChange={set('role')} options={ROLES} />
        <fieldset><legend className="field-label">What interests you</legend><div className="flex flex-wrap gap-2">{INTERESTS.map(i => { const on = likes.includes(i); return <button key={i} type="button" aria-pressed={on} onClick={() => setLikes(l => (on ? l.filter(x => x !== i) : [...l, i]))} className={cn('min-h-[38px] rounded-full border px-4 text-sm transition-colors duration-200', on ? 'border-umurage-strong bg-umurage-strong text-umurage-ongold' : 'border-umurage-border text-umurage-muted hover:border-umurage-gold/50')}>{i}</button>; })}</div></fieldset>
        {error && <p role="alert" className="rounded-xl border border-red-500/40 bg-red-900/15 px-3.5 py-2.5 text-sm text-red-400">{error}</p>}
        <div className="flex justify-end gap-2"><Link to="/profile" className="btn-quiet">Cancel</Link><button className="btn-gold" disabled={busy}>{busy && <Loader2 size={16} className="animate-spin" />} Save</button></div>
      </form>
    </div>
  );
};
export default EditProfile;
