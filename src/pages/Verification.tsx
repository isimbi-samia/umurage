import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BadgeCheck, Clock, Loader2, XCircle } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { db } from '@/lib/db';
import { timeAgo } from '@/lib/format';
import { Area, Field } from '@/components/common/Field';
import { EmptyState, ErrorState, PageHeader, PostSkeleton } from '@/components/common/Page';
import { cn } from '@/lib/utils';

interface Application { id: string; category: string; status: 'pending' | 'approved' | 'rejected'; review_notes: string | null; created_at: string }
const KINDS: [string, string][] = [['Traditional Artist', 'Musicians, dancers, craftspeople'], ['Historian', 'People who study and write our history'], ['Researcher', 'Culture and language research'], ['Cultural Educator', 'Teachers of culture and Kinyarwanda'], ['Museum Representative', 'Museum and gallery staff'], ['Heritage Organization', 'Groups and associations'], ['Emerging Cultural Creator', 'New voices sharing our culture'], ['Other', 'Something else']];

const Verification: React.FC = () => {
  const { user } = useAuth(); const { t } = useLanguage(); const qc = useQueryClient(); const [again, setAgain] = useState(false);
  const [f, setF] = useState({ full_name: user!.name, category: '', biography: user!.bio, evidence_description: '', links: '', awards: '', published_works: '' }); const set = (k: keyof typeof f) => (v: string) => setF(o => ({ ...o, [k]: v }));
  const { data: last, isLoading, error, refetch } = useQuery<Application | null>({ queryKey: ['verification', user!.id], queryFn: async () => { const { data, error } = await db.from<Application>('verification_applications').select().order('created_at', { ascending: false }).limit(1).maybeSingle(); if (error) throw new Error(error.message); return data; } });
  const send = useMutation({ mutationFn: async () => { const { links, ...v } = f; const { error } = await db.from('verification_applications').insert({ ...v, evidence_links: links.split(/\s+/).filter(Boolean).slice(0, 10) }); if (error) throw new Error(error.message); }, onSuccess: () => { setAgain(false); qc.invalidateQueries({ queryKey: ['verification'] }); } });
  const page = (body: React.ReactNode) => <div className="animate-fade-in mx-auto max-w-2xl"><PageHeader icon={<BadgeCheck size={24} />} title={t('nav.verify')} text="A badge that shows people who you are and what you do for our culture." />{body}</div>;
  if (isLoading) return page(<PostSkeleton />);
  if (error) return page(<ErrorState error={error} onRetry={refetch} />);
  if (user!.verified) return page(<EmptyState icon={<BadgeCheck size={24} />} title="You're verified" text={user!.verifiedType} />);
  if (last?.status === 'pending') return page(<EmptyState icon={<Clock size={24} />} title="Your request is being checked" text={`Sent as ${last.category}, ${timeAgo(last.created_at).toLowerCase()}. You'll get a notification when it's decided.`} />);
  if (last?.status === 'rejected' && !again) return page(<EmptyState icon={<XCircle size={24} />} title="Your last request wasn't approved" text={last.review_notes || 'You can send a new one with more about your work.'} action={<button className="btn-gold" onClick={() => setAgain(true)}>Try again</button>} />);
  return page(
    <form className="umurage-card space-y-6 p-5 sm:p-6" onSubmit={e => { e.preventDefault(); send.mutate(); }}>
      <fieldset><legend className="field-label">What describes you best?</legend><div className="grid gap-2.5 sm:grid-cols-2" role="radiogroup">{KINDS.map(([k, d]) => <button key={k} type="button" role="radio" aria-checked={f.category === k} onClick={() => set('category')(k)} className={cn('rounded-2xl border px-4 py-3 text-left transition-colors duration-200', f.category === k ? 'border-umurage-gold bg-umurage-gold/10' : 'border-umurage-border bg-umurage-surface hover:border-umurage-gold/50')}><span className="block text-sm font-semibold">{k}</span><span className="text-xs text-umurage-muted">{d}</span></button>)}</div></fieldset>
      <Field label="Your full name, or your organization's" value={f.full_name} onChange={set('full_name')} required maxLength={160} /><Area label="About you" value={f.biography} onChange={set('biography')} required maxLength={5000} />
      <Area label="Your work" value={f.evidence_description} onChange={set('evidence_description')} required maxLength={5000} placeholder="What you do, where, and since when" /><Area label="Links that show it (optional)" value={f.links} onChange={set('links')} rows={2} placeholder="One on each line" />
      <div className="grid gap-5 sm:grid-cols-2"><Area label="Awards (optional)" value={f.awards} onChange={set('awards')} rows={2} /><Area label="Published work (optional)" value={f.published_works} onChange={set('published_works')} rows={2} /></div>
      {send.error && <p role="alert" className="text-sm text-red-400">{(send.error as Error).message}</p>}
      <div className="flex items-center justify-between gap-4"><p className="text-xs text-umurage-subtle">Only the administrators see this.</p><button className="btn-gold" disabled={send.isPending || !f.category}>{send.isPending && <Loader2 size={16} className="animate-spin" />} Send request</button></div>
    </form>);
};
export default Verification;
