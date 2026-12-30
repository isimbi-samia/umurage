import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Search, Users } from 'lucide-react';
import { db } from '@/lib/db';
import { useAuth } from '@/contexts/AuthContext';
import { PostAuthor, withAuthors } from '@/hooks/usePosts';
import { FollowButton } from './RightSidebar';
import { Avatar, Verified } from '@/components/common/Avatar';
import { EmptyState, ErrorState, PageHeader, Repeat, RowSkeleton } from '@/components/common/Page';
import { nameOf } from '@/lib/format';
import { roleLabel } from '@/lib/roles';
import { Tabs } from '@/components/common/Glide';
import { useNavigate } from 'react-router-dom';

/** Who follows someone, and who they follow. */
const PeopleList: React.FC<{ kind: 'followers' | 'following' }> = ({ kind }) => {
  const { user } = useAuth(); const [q] = useSearchParams(); const go = useNavigate(); const id = q.get('user') || user!.id; const [find, setFind] = useState('');
  const mine = kind === 'followers' ? 'following_id' : 'follower_id', theirs = kind === 'followers' ? 'follower_id' : 'following_id';
  const who = useQuery<PostAuthor | null>({ queryKey: ['person', id], queryFn: async () => (await db.from<PostAuthor>('public_profiles').select('id,username,full_name').eq('id', id).maybeSingle()).data });
  const list = useQuery<PostAuthor[]>({ queryKey: ['people', kind, id], queryFn: async () => { const { data, error } = await db.from('follows').select('id,follower_id,following_id').eq(mine, id).order('created_at', { ascending: false }); if (error) throw new Error(error.message); return (await withAuthors(data as any[], theirs)).map(r => r.author).filter(a => a.username); } });
  const f = find.trim().toLowerCase(); const people = (list.data || []).filter(p => !f || `${p.full_name} ${p.username}`.toLowerCase().includes(f));
  return (
    <div className="animate-fade-in mx-auto max-w-2xl">
      <Link to={`/profile${id === user!.id ? '' : `?user=${id}`}`} className="btn-quiet -ml-3 mb-2"><ArrowLeft size={17} /> {id === user!.id ? 'Your profile' : nameOf(who.data)}</Link>
      <PageHeader icon={<Users size={24} />} title={kind === 'followers' ? 'Followers' : 'Following'} />
      <Tabs className="mb-4 w-fit" label="Which list" value={kind} onChange={k => go(`/profile/${k}${id === user!.id ? '' : `?user=${id}`}`, { replace: true })} items={[{ key: 'followers', label: 'Followers' }, { key: 'following', label: 'Following' }]} />
      {(list.data?.length || 0) > 8 && <div className="relative mb-4"><Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-umurage-subtle" /><input className="field !pl-11" value={find} onChange={e => setFind(e.target.value)} placeholder="Find someone" aria-label="Find someone" /></div>}
      {list.isLoading ? <Repeat n={6}><RowSkeleton /></Repeat> : list.error ? <ErrorState error={list.error} onRetry={list.refetch} /> : !people.length ? <EmptyState icon={<Users size={24} />} title={f ? 'Nobody matches that name' : kind === 'followers' ? 'No followers yet' : 'Not following anyone yet'} />
        : <ul className="umurage-card divide-y divide-umurage-border/60 overflow-hidden">{people.map(p => <li key={p.id}><Link to={`/profile?user=${p.id}`} className="flex items-center gap-3 p-3.5 transition-colors hover:bg-umurage-raised"><Avatar src={p.avatar_url} name={nameOf(p)} size={46} /><span className="min-w-0 flex-1"><span className="flex items-center gap-1.5"><span className="truncate text-sm font-semibold">{nameOf(p)}</span>{p.verified && <Verified type={p.verified_type} />}</span><span className="block truncate text-xs text-umurage-subtle">@{p.username} · {roleLabel(p.role)}</span></span>{p.id !== user!.id && <FollowButton id={p.id} />}</Link></li>)}</ul>}
    </div>
  );
};
export default PeopleList;
