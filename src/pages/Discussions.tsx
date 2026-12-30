import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { InfiniteData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowBigUp, ArrowLeft, Bookmark, Eye, Loader2, MessageCircle, MessagesSquare, Pin, Plus, SearchX, Send, Share2, Trash2, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { countView, PostAuthor, withAuthors } from '@/hooks/usePosts';
import { api } from '@/lib/api';
import { db } from '@/lib/db';
import { count, nameOf, plural, share, timeAgo } from '@/lib/format';
import { Avatar, Verified } from '@/components/common/Avatar';
import { Area, Choice, Field } from '@/components/common/Field';
import { Tabs } from '@/components/common/Glide';
import SearchBox from '@/components/common/SearchBox';
import PeoplePicker from '@/components/features/PeoplePicker';
import { NearEnd } from '@/components/features/PostList';
import { Confirm, EmptyState, ErrorState, Modal, PageHeader, PostSkeleton, ReadMore, Repeat, RowSkeleton } from '@/components/common/Page';
import { cn } from '@/lib/utils';

interface Topic { id: string; user_id: string; title: string; body: string; category: string; pinned: boolean; votes: number; replies_count: number; views_count: number; created_at: string; author: PostAuthor; voted: boolean; saved: boolean }
interface Reply { id: string; topic_id: string; user_id: string; content: string; votes: number; created_at: string; author: PostAuthor; voted: boolean; sending?: boolean }
type Pages = InfiniteData<Topic[]>;
const CATS = ['General', 'History', 'Traditions', 'Language', 'Music', 'Dance', 'Arts', 'Ceremonies', 'Education', 'Nature'];
const SIZE = 15; const bad = (e: { message: string } | null) => { if (e) throw new Error(e.message); };

async function dress(rows: Omit<Topic, 'author' | 'voted' | 'saved'>[] | null, me: string): Promise<Topic[]> {
  if (!rows?.length) return []; const ids = rows.map(r => r.id);
  const [people, votes, saves] = await Promise.all([withAuthors(rows), db.from('discussion_votes').select('topic_id').eq('user_id', me).in('topic_id', ids), db.from('discussion_saves').select('topic_id').in('topic_id', ids)]);
  const v = new Set((votes.data || []).map((x: any) => x.topic_id)), s = new Set((saves.data || []).map((x: any) => x.topic_id)); return people.map(r => ({ ...r, voted: v.has(r.id), saved: s.has(r.id) }));
}
/** Vote and save: shown at once, taken back if the server says no. */
function useTopicActions() {
  const qc = useQueryClient();
  const patch = (id: string, f: (t: Topic) => Topic) => { qc.setQueriesData<Pages>({ queryKey: ['topics'] }, d => d?.pages && { ...d, pages: d.pages.map(p => p.map(t => (t.id === id ? f(t) : t))) }); qc.setQueryData<Topic>(['topic', id], t => (t ? f(t) : t)); };
  const flip = (on: boolean) => (t: Topic): Topic => (t.voted === on ? t : { ...t, voted: on, votes: t.votes + (on ? 1 : -1) });
  const vote = useMutation({ mutationFn: (t: Topic) => api('discussions.php', { do: 'vote', topic_id: t.id, vote: 'up' }), onMutate: t => patch(t.id, flip(!t.voted)), onSuccess: (r, t) => patch(t.id, x => ({ ...x, votes: r.votes, voted: r.vote === 'up' })), onError: (e: Error, t) => { patch(t.id, flip(t.voted)); toast.error(e.message); } });
  const save = useMutation({ mutationFn: async (t: Topic) => { const r = t.saved ? await db.from('discussion_saves').delete().eq('topic_id', t.id) : await db.from('discussion_saves').insert({ topic_id: t.id }); bad(r.error); }, onMutate: t => patch(t.id, x => ({ ...x, saved: !t.saved })), onSuccess: () => qc.invalidateQueries({ queryKey: ['topics', { saved: true }], refetchType: 'none' }), onError: (e: Error, t) => { patch(t.id, x => ({ ...x, saved: t.saved })); toast.error(e.message); } });
  return { vote, save, patch };
}
const Actions: React.FC<{ topic: Topic; onReply?: () => void }> = ({ topic: t, onReply }) => {
  const { vote, save } = useTopicActions(); const b = 'flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-umurage-muted transition-colors hover:bg-umurage-raised active:scale-95';
  return <div className="flex items-center gap-1"><button className={cn(b, t.voted && 'text-umurage-gold')} aria-pressed={t.voted} aria-label={t.voted ? 'Take back your vote' : 'Vote up'} onClick={() => vote.mutate(t)}><ArrowBigUp size={21} fill={t.voted ? 'currentColor' : 'none'} />{t.votes}</button><button className={b} onClick={onReply} aria-label="Replies"><MessageCircle size={18} />{count(t.replies_count)}</button><span className="flex items-center gap-1.5 px-2 text-xs text-umurage-subtle"><Eye size={14} />{count(t.views_count)}</span><span className="ml-auto" /><button className={b} aria-label="Share" onClick={async () => { if (await share(`/discussions?topic=${t.id}`, t.title) === 'copied') toast.success('Link copied.'); }}><Share2 size={17} /></button><button className={cn(b, t.saved && 'text-umurage-gold')} aria-pressed={t.saved} aria-label={t.saved ? 'Remove from saved' : 'Save'} onClick={() => save.mutate(t)}><Bookmark size={18} fill={t.saved ? 'currentColor' : 'none'} /></button></div>;
};
const By: React.FC<{ a: PostAuthor; id: string; at: string; size?: number }> = ({ a, id, at, size = 38 }) => <div className="flex min-w-0 items-center gap-2.5"><Link to={`/profile?user=${id}`}><Avatar src={a.avatar_url} name={nameOf(a)} size={size} /></Link><div className="min-w-0"><Link to={`/profile?user=${id}`} className="flex items-center gap-1 text-sm font-semibold hover:text-umurage-gold"><span className="truncate">{nameOf(a)}</span>{a.verified && <Verified size={14} />}</Link><p className="text-xs text-umurage-subtle">{timeAgo(at)}</p></div></div>;

const NewTopic: React.FC<{ onClose: () => void; onDone: (id: string) => void }> = ({ onClose, onDone }) => {
  const qc = useQueryClient(); const [f, setF] = useState({ title: '', body: '', category: 'General' }), [people, setPeople] = useState<string[]>([]), [inviting, setInviting] = useState(false); const set = (k: keyof typeof f) => (v: string) => setF(o => ({ ...o, [k]: v }));
  const add = useMutation({ mutationFn: async () => { const { data, error } = await db.from<Topic>('discussion_topics').insert({ ...f, title: f.title.trim(), body: f.body.trim() }).select().single(); bad(error); if (people.length) await api('discussions.php', { do: 'invite', topic_id: data.id, people }).catch(() => toast.info('Your discussion is up, but the invitations didn\'t go out.')); return data.id; }, onSuccess: id => { qc.invalidateQueries({ queryKey: ['topics'] }); onDone(id); } });
  return <Modal onClose={onClose} title="Start a discussion" busy={add.isPending} footer={<><button className="btn-quiet" onClick={onClose}>Cancel</button><button className="btn-gold" form="topic" disabled={add.isPending || !f.title.trim() || !f.body.trim()}>{add.isPending && <Loader2 size={16} className="animate-spin" />} Post</button></>}><form id="topic" className="space-y-5" onSubmit={e => { e.preventDefault(); add.mutate(); }}><Field label="Your question or subject" value={f.title} onChange={set('title')} maxLength={200} required /><Area label="Say more" value={f.body} onChange={set('body')} rows={6} maxLength={10000} required /><Choice label="Subject" value={f.category} onChange={set('category')} options={CATS} />{inviting ? <div><span className="field-label">Invite people{people.length ? ` (${people.length})` : ''}</span><PeoplePicker chosen={people} onChange={setPeople} /></div> : <button type="button" className="btn-outline-gold" onClick={() => setInviting(true)}><UserPlus size={16} /> Invite people</button>}{add.error && <p role="alert" className="text-sm text-red-400">{(add.error as Error).message}</p>}</form></Modal>;
};

const TopicView: React.FC<{ id: string; onBack: () => void }> = ({ id, onBack }) => {
  const { user } = useAuth(); const qc = useQueryClient(); const { patch } = useTopicActions(); const [text, setText] = useState(''), [ask, setAsk] = useState<string | null>(null), [invite, setInvite] = useState(false), [people, setPeople] = useState<string[]>([]);
  const topic = useQuery<Topic | null>({ queryKey: ['topic', id], staleTime: 30_000, placeholderData: () => { for (const [, d] of qc.getQueriesData<Pages>({ queryKey: ['topics'] })) { const t = d?.pages?.flat().find(x => x.id === id); if (t) return t; } return undefined; }, queryFn: async () => { const { data, error } = await db.from<any>('discussion_topics').select().eq('id', id); bad(error); return (await dress(data, user!.id))[0] || null; } });
  const replies = useQuery<Reply[]>({ queryKey: ['replies', id], refetchInterval: 20_000, queryFn: async () => { const { data, error } = await db.from<any>('discussion_replies').select().eq('topic_id', id).order('created_at').limit(500); bad(error); if (!data.length) return []; const [rows, v] = await Promise.all([withAuthors(data), db.from('discussion_votes').select('reply_id').in('reply_id', data.map((r: any) => r.id))]); const mine = new Set((v.data || []).map((x: any) => x.reply_id)); return rows.map(r => ({ ...r, voted: mine.has(r.id) })) as Reply[]; } });
  useEffect(() => { countView('topic', id); }, [id]);
  const say = useMutation({
    mutationFn: async (content: string) => { const { data, error } = await db.from<Reply>('discussion_replies').insert({ topic_id: id, content }).select().single(); bad(error); return data; },
    onMutate: async content => { await Promise.all([qc.cancelQueries({ queryKey: ['replies', id] }), qc.cancelQueries({ queryKey: ['topic', id] })]); const tmp = `new-${Date.now()}`; qc.setQueryData<Reply[]>(['replies', id], l => [...(l || []), { id: tmp, topic_id: id, user_id: user!.id, content, votes: 0, created_at: new Date().toISOString(), voted: false, sending: true, author: { id: user!.id, username: user!.username, full_name: user!.name, avatar_url: user!.avatarUrl, verified: user!.verified } }]); patch(id, t => ({ ...t, replies_count: t.replies_count + 1 })); return tmp; },
    onSuccess: (d, _c, tmp) => qc.setQueryData<Reply[]>(['replies', id], l => l?.map(r => (r.id === tmp ? { ...r, ...d, sending: false } : r))),
    onSettled: () => { qc.invalidateQueries({ queryKey: ['replies', id] }); qc.invalidateQueries({ queryKey: ['topic', id] }); },
    onError: (e: Error, c, tmp) => { qc.setQueryData<Reply[]>(['replies', id], l => l?.filter(r => r.id !== tmp)); patch(id, t => ({ ...t, replies_count: Math.max(0, t.replies_count - 1) })); setText(c); toast.error(e.message); },
  });
  const voteReply = useMutation({ mutationFn: (r: Reply) => api('discussions.php', { do: 'vote', reply_id: r.id, vote: 'up' }), onSuccess: (a, r) => qc.setQueryData<Reply[]>(['replies', id], l => l?.map(x => (x.id === r.id ? { ...x, votes: a.votes, voted: a.vote === 'up' } : x))), onError: (e: Error) => toast.error(e.message) });
  const remove = useMutation({ mutationFn: async (what: string) => { const { error } = await db.from(what === 'topic' ? 'discussion_topics' : 'discussion_replies').delete().eq('id', what === 'topic' ? id : what); bad(error); }, onSuccess: (_d, what) => { setAsk(null); qc.invalidateQueries({ queryKey: ['topics'] }); if (what === 'topic') onBack(); else { qc.setQueryData<Reply[]>(['replies', id], l => l?.filter(r => r.id !== what)); patch(id, t => ({ ...t, replies_count: Math.max(0, t.replies_count - 1) })); } }, onError: (e: Error) => toast.error(e.message) });
  const send = useMutation({ mutationFn: () => api('discussions.php', { do: 'invite', topic_id: id, people }), onSuccess: () => { toast.success('Invited.'); setInvite(false); setPeople([]); }, onError: (e: Error) => toast.error(e.message) });
  const t = topic.data; const back = <button onClick={onBack} className="btn-quiet -ml-3 mb-2"><ArrowLeft size={17} /> All discussions</button>;
  if (!t) return <>{back}{topic.isLoading ? <PostSkeleton /> : topic.error ? <ErrorState error={topic.error} onRetry={() => topic.refetch()} /> : <EmptyState icon={<SearchX size={24} />} title="This discussion is no longer here" />}</>;
  return (
    <div className="animate-fade-in mx-auto max-w-3xl">{back}
      <article className="umurage-card p-4 sm:p-6"><div className="flex items-center justify-between gap-3"><By a={t.author} id={t.user_id} at={t.created_at} /><span className="type-badge flex-shrink-0">{t.category}</span></div><h1 className="mt-4 text-2xl font-bold leading-tight">{t.title}</h1><p className="mt-3 whitespace-pre-line break-words leading-relaxed text-umurage-cream/90">{t.body}</p>
        <div className="-mx-2 mt-4 border-t border-umurage-border pt-2"><Actions topic={t} onReply={() => document.getElementById('reply')?.focus()} /></div><div className="mt-1 flex flex-wrap gap-2"><button className="btn-outline-gold" onClick={() => setInvite(true)}><UserPlus size={16} /> Invite people</button>{(t.user_id === user!.id || user!.isAdmin) && <button className="btn-quiet hover:!text-red-400" onClick={() => setAsk('topic')}><Trash2 size={16} /> Delete</button>}</div></article>
      <h2 className="mb-3 mt-6 font-semibold">{plural(t.replies_count, 'reply', 'replies')}</h2>
      {replies.isLoading ? <Repeat n={3}><RowSkeleton /></Repeat> : replies.error && !replies.data ? <ErrorState error={replies.error} onRetry={() => replies.refetch()} /> : !replies.data?.length ? <p className="py-6 text-center text-sm text-umurage-subtle">No replies yet. What do you know about this?</p> : <ul className="space-y-3">{replies.data.map(r => <li key={r.id} className={cn('umurage-card animate-fade-in p-4', r.sending && 'opacity-60')}><By a={r.author} id={r.user_id} at={r.created_at} size={34} /><div className="mt-2.5"><ReadMore text={r.content} lines={10} className="!text-umurage-cream/90" /></div>{!r.sending && <div className="-mb-2 -ml-3 mt-1 flex items-center"><button className={cn('btn-quiet', r.voted && '!text-umurage-gold')} aria-pressed={r.voted} aria-label="Vote up" onClick={() => voteReply.mutate(r)}><ArrowBigUp size={19} fill={r.voted ? 'currentColor' : 'none'} /> {r.votes}</button>{(r.user_id === user!.id || user!.isAdmin) && <button className="btn-quiet text-xs hover:!text-red-400" onClick={() => setAsk(r.id)}>Delete</button>}</div>}</li>)}</ul>}
      <form onSubmit={e => { e.preventDefault(); const c = text.trim(); if (c) { setText(''); say.mutate(c); } }} className="umurage-card mt-4 p-3"><textarea id="reply" value={text} onChange={e => setText(e.target.value)} maxLength={6000} rows={3} placeholder="Write a reply" aria-label="Write a reply" className="field !min-h-[84px]" /><div className="mt-2 flex justify-end"><button className="btn-gold" disabled={!text.trim()}><Send size={16} /> Reply</button></div></form>
      {ask && <Confirm title={ask === 'topic' ? 'Delete this discussion?' : 'Delete this reply?'} text={ask === 'topic' ? 'All its replies go too.' : undefined} busy={remove.isPending} onClose={() => setAsk(null)} onYes={() => remove.mutate(ask)} />}
      {invite && <Modal onClose={() => setInvite(false)} title="Invite people" footer={<button className="btn-gold" disabled={!people.length || send.isPending} onClick={() => send.mutate()}>Invite{people.length ? ` ${people.length}` : ''}</button>}><PeoplePicker chosen={people} onChange={setPeople} /></Modal>}
    </div>
  );
};

const Discussions: React.FC = () => {
  const { t } = useLanguage(); const { user } = useAuth(); const [params, setParams] = useSearchParams(); const open = params.get('topic'); const [cat, setCat] = useState('All'), [find, setFind] = useState(''), [add, setAdd] = useState(false);
  const list = useInfiniteQuery<Topic[], Error, Pages, unknown[], number>({ queryKey: ['topics', { saved: cat === 'Saved' }, cat, find], enabled: !open, initialPageParam: 0, staleTime: 30_000, getNextPageParam: (last, all) => (last.length === SIZE ? all.length * SIZE : undefined),
    queryFn: async ({ pageParam }) => {
      let ids: string[] | null = null; if (cat === 'Saved') { const s = await db.from('discussion_saves').select('topic_id').order('created_at', { ascending: false }).limit(200); bad(s.error); ids = (s.data || []).map((x: any) => x.topic_id); if (!ids.length) return []; }
      let q = db.from<any>('discussion_topics').select().order('pinned', { ascending: false }).order('created_at', { ascending: false }).range(pageParam, pageParam + SIZE - 1); if (ids) q = q.in('id', ids); else if (cat !== 'All') q = q.eq('category', cat);
      if (find) { const x = `%${find.replace(/[%_\\]/g, '\\$&')}%`; q = q.or([['title', 'ilike', x], ['body', 'ilike', x]]); } const { data, error } = await q; bad(error); return dress(data, user!.id);
    } });
  if (open) return <TopicView key={open} id={open} onBack={() => setParams({})} />;
  const topics = [...new Map((list.data?.pages.flat() || []).map(x => [x.id, x])).values()]; const button = <button className="btn-gold" onClick={() => setAdd(true)}><Plus size={17} /> Start a discussion</button>;
  return (
    <div className="animate-fade-in mx-auto max-w-3xl">
      <PageHeader icon={<MessagesSquare size={24} />} title={t('nav.discussions')} text="Ask, answer and compare what you know." actions={button} />
      <div className="mb-5 space-y-3"><SearchBox value={find} onChange={setFind} label="Search discussions" /><Tabs label="Subject" value={cat} onChange={setCat} size="sm" items={['All', 'Saved', ...CATS].map(k => ({ key: k, label: k }))} /></div>
      {list.isLoading ? <Repeat n={4} className="space-y-4"><PostSkeleton /></Repeat> : list.error && !topics.length ? <ErrorState error={list.error} onRetry={() => list.refetch()} /> : !topics.length ? <EmptyState icon={<MessagesSquare size={24} />} title={find ? 'Nothing matches' : cat === 'Saved' ? 'Nothing saved yet' : 'No discussions here yet'} text={find || cat === 'Saved' ? undefined : 'Ask the first question.'} action={!find && cat !== 'Saved' && button} />
        : <div className="space-y-4">{topics.map(x => <article key={x.id} className="umurage-card animate-fade-in px-4 pb-2 pt-4 sm:px-5">{x.pinned && <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-umurage-gold"><Pin size={13} /> Pinned</p>}<div className="flex items-center justify-between gap-3"><By a={x.author} id={x.user_id} at={x.created_at} /><span className="type-badge flex-shrink-0">{x.category}</span></div><Link to={`/discussions?topic=${x.id}`} className="group mt-3 block"><h2 className="text-lg font-semibold leading-snug group-hover:text-umurage-gold">{x.title}</h2><p className="mt-1 line-clamp-3 text-sm leading-relaxed text-umurage-muted">{x.body}</p></Link><div className="-mx-3 mt-2"><Actions topic={x} onReply={() => setParams({ topic: x.id })} /></div></article>)}{list.hasNextPage && !list.isFetchNextPageError && <NearEnd busy={list.isFetchingNextPage} onNear={() => list.fetchNextPage()} />}{list.isFetchingNextPage && <PostSkeleton />}</div>}
      {add && <NewTopic onClose={() => setAdd(false)} onDone={id => { setAdd(false); setParams({ topic: id }); }} />}
    </div>
  );
};
export default Discussions;
