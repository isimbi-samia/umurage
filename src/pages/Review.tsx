import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BadgeCheck, CheckCheck, ExternalLink, Lock, MapPin, ShieldCheck, Store } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { api, withMedia } from '@/lib/api';
import { timeAgo } from '@/lib/format';
import { Avatar } from '@/components/common/Avatar';
import { Area } from '@/components/common/Field';
import { Tabs } from '@/components/common/Glide';
import { EmptyState, ErrorState, Modal, PageHeader, PostSkeleton, Repeat } from '@/components/common/Page';

type Kind = 'verification' | 'seller' | 'place'; type Row = Record<string, any>;
const Fact: React.FC<{ k: string; v?: React.ReactNode }> = ({ k, v }) => (v ? <div><dt className="text-xs text-umurage-subtle">{k}</dt><dd className="whitespace-pre-line break-words text-sm">{v}</dd></div> : null);
const Out: React.FC<{ href: string }> = ({ href }) => (/^https?:\/\/\S+$/i.test(href) ? <a href={href} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 break-all text-umurage-gold hover:underline"><ExternalLink size={13} className="flex-shrink-0" /> {href}</a> : <span>{href}</span>);

/** For administrators: everything that waits for a decision. */
const Review: React.FC = () => {
  const { user } = useAuth(); const { t } = useLanguage(); const qc = useQueryClient(); const [tab, setTab] = useState<Kind>('verification'), [no, setNo] = useState<Row | null>(null), [note, setNote] = useState('');
  const { data, isLoading, error, refetch } = useQuery<{ verification: Row[]; sellers: Row[]; places: Row[] }>({ queryKey: ['review'], enabled: user!.isAdmin, refetchInterval: 60_000, queryFn: async () => withMedia(await api('review.php')) });
  const act = useMutation({ mutationFn: (v: { id: string; approve: boolean; note?: string }) => api('review.php', { kind: tab, ...v }), onSuccess: (_d, v) => { toast.success(v.approve ? 'Approved.' : 'Turned down.'); setNo(null); setNote(''); qc.invalidateQueries({ queryKey: ['review'] }); if (tab === 'place') qc.invalidateQueries({ queryKey: ['places'] }); }, onError: (e: Error) => { toast.error(e.message); refetch(); } });
  if (!user!.isAdmin) return <EmptyState icon={<Lock size={24} />} title="This page is for administrators" action={<Link to="/" className="btn-gold">Back to the feed</Link>} />;
  const rows = !data ? [] : tab === 'verification' ? data.verification : tab === 'seller' ? data.sellers : data.places; const name = (r: Row) => r.full_name || r.business_name || r.name;
  return (
    <div className="animate-fade-in mx-auto max-w-3xl"><PageHeader icon={<ShieldCheck size={24} />} title={t('nav.review')} text="Requests that wait for your decision." />
      <Tabs<Kind> label="Kind" className="mb-5" value={tab} onChange={setTab} items={[{ key: 'verification', label: 'Badges', icon: <BadgeCheck size={15} />, count: data?.verification.length }, { key: 'seller', label: 'Shops', icon: <Store size={15} />, count: data?.sellers.length }, { key: 'place', label: 'Places', icon: <MapPin size={15} />, count: data?.places.length }]} />
      {isLoading ? <Repeat n={2} className="space-y-4"><PostSkeleton /></Repeat> : error ? <ErrorState error={error} onRetry={refetch} /> : !rows.length ? <EmptyState icon={<CheckCheck size={24} />} title="Nothing is waiting" /> : <div className="space-y-4">{rows.map(r => (
        <article key={r.id} className="umurage-card animate-fade-in p-4 sm:p-5">
          <div className="flex items-center gap-3">{tab !== 'place' && <Avatar src={r.avatar_url} name={name(r)} size={42} />}<div className="min-w-0 flex-1"><h2 className="font-semibold">{name(r)}</h2><p className="text-xs text-umurage-subtle">{r.username ? <Link className="hover:text-umurage-gold" to={`/profile?user=${r.user_id || r.created_by}`}>@{r.username}</Link> : 'Starter list'} · {timeAgo(r.created_at)}</p></div>{r.category && <span className="type-badge">{String(r.category).replace(/_/g, ' ')}</span>}</div>
          <dl className="mt-4 space-y-3"><Fact k="About" v={r.biography || r.description} /><Fact k="Work" v={r.evidence_description} /><Fact k="Awards" v={r.awards} /><Fact k="Published" v={r.published_works} />{r.evidence_links?.length > 0 && <Fact k="Links" v={r.evidence_links.map((x: string) => <Out key={x} href={x} />)} />}
            {tab === 'seller' && <><Fact k="Phone" v={r.phone} /><Fact k="Email" v={r.email} /><Fact k="Where" v={[r.city, r.district].filter(Boolean).join(', ')} /></>}
            {tab === 'place' && <><Fact k="History" v={r.historical_context} /><Fact k="Where" v={<a href={`https://www.openstreetmap.org/?mlat=${r.latitude}&mlon=${r.longitude}#map=15/${r.latitude}/${r.longitude}`} target="_blank" rel="noopener noreferrer" className="text-umurage-gold hover:underline">{[r.district, r.province].filter(Boolean).join(', ') || 'See the spot'} ({Number(r.latitude).toFixed(4)}, {Number(r.longitude).toFixed(4)})</a>} /><Fact k="Source" v={r.sources} /></>}</dl>
          <div className="mt-5 flex justify-end gap-2"><button className="btn-quiet" disabled={act.isPending} onClick={() => setNo(r)}>Turn down</button><button className="btn-gold" disabled={act.isPending} onClick={() => act.mutate({ id: r.id, approve: true })}>Approve</button></div>
        </article>))}</div>}
      {no && <Modal onClose={() => setNo(null)} title={`Turn down ${name(no)}?`} busy={act.isPending} footer={<><button className="btn-quiet" onClick={() => setNo(null)}>Cancel</button><button className="btn-gold !bg-red-600 !text-white" disabled={act.isPending} onClick={() => act.mutate({ id: no.id, approve: false, note })}>Turn down</button></>}><Area label="Why (they will see this)" value={note} onChange={setNote} maxLength={1000} /></Modal>}
    </div>
  );
};
export default Review;
