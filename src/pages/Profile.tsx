import React, { useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BookOpen, Bookmark, CalendarDays, Camera, ImagePlus, Loader2, MapPin, MessageCircle, Mic, Pencil, Settings, UserX } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { db } from '@/lib/db';
import { uploadFile } from '@/lib/uploadMedia';
import { startChat } from '@/hooks/useMessages';
import { useRecordings } from '@/hooks/useRecordings';
import PostList from '@/components/features/PostList';
import RecordingCard from '@/components/features/RecordingCard';
import { FollowButton } from '@/components/features/RightSidebar';
import { Avatar, Verified } from '@/components/common/Avatar';
import { Tabs } from '@/components/common/Glide';
import { EmptyState, ErrorState, PostSkeleton, Repeat, Skeleton } from '@/components/common/Page';
import { count, nameOf } from '@/lib/format';
import { roleLabel } from '@/lib/roles';
import { BASE } from '@/lib/api';

interface Person { id: string; username: string; full_name: string; avatar_url: string | null; cover_image_url: string | null; bio: string | null; location: string | null; interests: string[] | null; role: string; verified: boolean; verified_type: string | null; followers_count: number; following_count: number; posts_count: number; created_at: string }

const Recordings: React.FC<{ id: string; mine: boolean }> = ({ id, mine }) => {
  const { data, isLoading, error, refetch } = useRecordings(id);
  if (isLoading) return <PostSkeleton />; if (error) return <ErrorState error={error} onRetry={refetch} />;
  return data?.length ? <div className="space-y-4">{data.map(r => <RecordingCard key={r.id} item={r} />)}</div> : <EmptyState icon={<Mic size={24} />} title="No recordings yet" text={mine ? 'Record a story from an elder, a song or a proverb.' : undefined} action={mine && <Link to="/oral-history?record=1" className="btn-gold">Record one</Link>} />;
};

const Profile: React.FC = () => {
  const { user, updateProfile } = useAuth(); const [q, setQ] = useSearchParams(); const go = useNavigate();
  const id = q.get('user') || user!.id, mine = id === user!.id; const tab = (mine && q.get('tab') === 'saved' ? 'saved' : q.get('tab') === 'recordings' ? 'recordings' : 'posts') as 'posts' | 'saved' | 'recordings';
  const [busy, setBusy] = useState<'' | 'avatar' | 'cover' | 'chat'>(''); const pic = useRef<HTMLInputElement>(null), cover = useRef<HTMLInputElement>(null);
  const { data: p, isLoading, error, refetch } = useQuery<Person | null>({ queryKey: ['profile', id], staleTime: 60_000, queryFn: async () => { const { data, error } = await db.from<Person>('public_profiles').select().eq('id', id).maybeSingle(); if (error) throw new Error(error.message); return data; } });
  const change = (what: 'avatar' | 'cover') => async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
    setBusy(what); try { const u = await uploadFile(f); await updateProfile(what === 'avatar' ? { avatar_url: u } : { cover_image_url: u }); } catch (x) { toast.error((x as Error).message); } setBusy('');
  };
  const chat = async () => { setBusy('chat'); try { go(`/messages?chat=${await startChat(id)}`); } catch (x) { toast.error((x as Error).message); setBusy(''); } };
  if (isLoading) return <div><Skeleton className="h-40 w-full !rounded-3xl" /><div className="-mt-10 px-6"><Skeleton className="h-24 w-24 !rounded-full" /></div><Repeat n={1} className="mt-6"><PostSkeleton /></Repeat></div>;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  if (!p) return <EmptyState icon={<UserX size={24} />} title="This person isn't here any more" action={<Link to="/" className="btn-gold">Back to the feed</Link>} />;
  const stat = (n: number, label: string, to?: string) => { const c = <><span className="block text-lg font-bold leading-tight">{count(n)}</span><span className="text-xs text-umurage-muted">{label}</span></>; return to ? <Link to={to + (mine ? '' : `?user=${id}`)} className="rounded-xl px-3 py-1.5 text-center transition-colors hover:bg-umurage-raised">{c}</Link> : <div className="px-3 py-1.5 text-center">{c}</div>; };
  return (
    <div className="animate-fade-in">
      <section className="umurage-card mb-5 overflow-hidden">
        <div className="relative h-36 bg-umurage-raised sm:h-48"><img src={p.cover_image_url || `${BASE}img/inyambo.webp`} alt="" className="h-full w-full object-cover" />
          {mine && <><button onClick={() => cover.current?.click()} disabled={!!busy} className="absolute right-3 top-3 flex h-10 items-center gap-2 rounded-xl bg-black/55 px-3 text-xs font-medium text-white backdrop-blur-sm transition-colors hover:bg-black/75">{busy === 'cover' ? <Loader2 size={15} className="animate-spin" /> : <ImagePlus size={15} />} Change cover</button><input ref={cover} type="file" accept="image/*" hidden onChange={change('cover')} /></>}</div>
        <div className="px-4 pb-5 sm:px-6">
          <div className="-mt-12 flex items-end justify-between gap-3">
            <div className="relative rounded-full border-4 border-umurage-card bg-umurage-card"><Avatar src={p.avatar_url} name={nameOf(p)} size={96} className="block" />{mine && <><button onClick={() => pic.current?.click()} disabled={!!busy} aria-label="Change your photo" className="absolute bottom-0 right-0 flex h-9 w-9 items-center justify-center rounded-full border-2 border-umurage-card bg-umurage-strong text-umurage-ongold">{busy === 'avatar' ? <Loader2 size={16} className="animate-spin" /> : <Camera size={16} />}</button><input ref={pic} type="file" accept="image/*" hidden onChange={change('avatar')} /></>}</div>
            <div className="flex gap-2">{mine ? <><Link to="/profile/edit" className="btn-outline-gold"><Pencil size={15} /> Edit</Link><Link to="/settings" className="btn-icon border border-umurage-border" aria-label="Settings"><Settings size={18} /></Link></> : <><button onClick={chat} disabled={!!busy} aria-label="Message" className="btn-outline-gold !px-3 sm:!px-4">{busy === 'chat' ? <Loader2 size={17} className="animate-spin" /> : <MessageCircle size={17} />}<span className="hidden sm:inline">Message</span></button><FollowButton id={id} className="!min-h-[40px] !px-5 !text-sm" /></>}</div>
          </div>
          <h1 className="mt-3 flex items-center gap-2 text-2xl font-bold leading-tight">{nameOf(p)}{p.verified && <Verified type={p.verified_type} size={20} />}</h1>
          <p className="text-sm text-umurage-muted">@{p.username} · {p.verified && p.verified_type ? p.verified_type : roleLabel(p.role)}</p>
          {p.bio ? <p className="mt-3 whitespace-pre-line text-sm leading-relaxed">{p.bio}</p> : mine && <Link to="/profile/edit" className="mt-3 inline-block text-sm text-umurage-gold hover:underline">Say a few words about yourself</Link>}
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-umurage-subtle">{p.location && <span className="flex items-center gap-1.5"><MapPin size={13} /> {p.location}</span>}<span className="flex items-center gap-1.5"><CalendarDays size={13} /> Joined {new Date(p.created_at).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</span></p>
          {!!p.interests?.length && <div className="mt-3 flex flex-wrap gap-1.5">{p.interests.map(i => <span key={i} className="rounded-lg bg-umurage-raised px-2.5 py-1 text-xs text-umurage-muted">{i}</span>)}</div>}
          <div className="-ml-3 mt-3 flex">{stat(p.posts_count, p.posts_count === 1 ? 'Post' : 'Posts')}{stat(p.followers_count, p.followers_count === 1 ? 'Follower' : 'Followers', '/profile/followers')}{stat(p.following_count, 'Following', '/profile/following')}</div>
        </div>
      </section>
      <Tabs label="What to show" className="mb-5" value={tab} onChange={k => setQ(o => { const n = new URLSearchParams(o); if (k === 'posts') n.delete('tab'); else n.set('tab', k); return n; }, { replace: true })}
        items={[{ key: 'posts', label: 'Posts', icon: <BookOpen size={15} /> }, { key: 'recordings', label: 'Recordings', icon: <Mic size={15} /> }, ...(mine ? [{ key: 'saved' as const, label: 'Saved', icon: <Bookmark size={15} /> }] : [])]} />
      {tab === 'recordings' ? <Recordings id={id} mine={mine} /> : tab === 'saved' ? <PostList key="saved" filter={{ saved: true }} empty={<EmptyState icon={<Bookmark size={24} />} title="Nothing saved yet" text="Tap the bookmark on a post to keep it here." />} />
        : <PostList key={id} filter={{ user: id, tab: 'recent' }} empty={<EmptyState icon={<BookOpen size={24} />} title="No posts yet" text={mine ? 'What you share will show here.' : `${nameOf(p)} hasn't shared anything yet.`} action={mine && <Link to="/upload" className="btn-gold">Share something</Link>} />} />}
    </div>
  );
};
export default Profile;
