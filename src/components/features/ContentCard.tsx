import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bookmark, BookOpen, Clapperboard, Eye, FileText, Heart, Image as ImageIcon, MapPin, MessageCircle, Mic, MoreHorizontal, Music, Play, Send, Share2, Trash2, Video } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { Comment, countShare, Post, useAddComment, useComments, useDeleteComment, useDeletePost, useToggleLike, useToggleSave } from '@/hooks/usePosts';
import { useAddStory } from '@/hooks/useStories';
import { useToggleFollow } from '@/hooks/useFollow';
import { extractSoundFromTags } from '@/lib/soundMetadata';
import { Avatar, Verified } from '@/components/common/Avatar';
import { Confirm, Picture, ReadMore, Repeat, RowSkeleton } from '@/components/common/Page';
import { count, nameOf, plural, share, timeAgo } from '@/lib/format';
import { prefetch } from '@/routes';
import { cn } from '@/lib/utils';

export const TYPE_ICON: Record<string, React.ElementType> = { video: Video, article: FileText, audio: Mic, book: BookOpen, image: ImageIcon, document: FileText, story: Clapperboard };
export const TypeBadge: React.FC<{ type: string }> = ({ type }) => { const I = TYPE_ICON[type] || FileText; return <span className={`type-badge ${type}`}><I size={12} /> {type}</span>; };

/** The small menu with the things you do less often. */
const More: React.FC<{ post: Post; onDeleted?: () => void }> = ({ post, onDeleted }) => {
  const { user } = useAuth(); const [open, setOpen] = useState(false), [ask, setAsk] = useState(false); const del = useDeletePost(), story = useAddStory();
  const mine = user?.id === post.user_id || user?.isAdmin; const media = post.type === 'video' && post.media_url ? post.media_url : post.thumbnail_url || (post.type === 'image' ? post.media_url : null);
  const item = 'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm hover:bg-umurage-raised disabled:opacity-50';
  return (
    <div className="relative" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false); }} onKeyDown={e => e.key === 'Escape' && setOpen(false)}>
      <button className="btn-icon !h-9 !w-9" aria-label="More" aria-expanded={open} onClick={() => setOpen(o => !o)}><MoreHorizontal size={18} /></button>
      {open && <div className="animate-fade-in absolute right-0 top-10 z-20 w-56 rounded-2xl border border-umurage-border bg-umurage-card p-1.5 shadow-lift">
        <button className={item} disabled={!media || story.isPending} onClick={() => { setOpen(false); story.mutate({ media_url: media!, type: post.type === 'video' && media === post.media_url ? 'video' : 'image', caption: post.title }); }}><Clapperboard size={16} /> Add to my story</button>
        {mine && <button className={cn(item, 'text-red-400')} onClick={() => { setOpen(false); setAsk(true); }}><Trash2 size={16} /> Delete post</button>}
      </div>}
      {ask && <Confirm title="Delete this post?" text="Its likes and comments go too. This can't be undone." busy={del.isPending} onClose={() => setAsk(false)} onYes={() => del.mutate(post.id, { onSuccess: () => { setAsk(false); onDeleted?.(); } })} />}
    </div>
  );
};

export const PostHeader: React.FC<{ post: Post; onDeleted?: () => void }> = ({ post, onDeleted }) => {
  const { user } = useAuth(); const follow = useToggleFollow(); const a = post.author; const to = `/profile?user=${post.user_id}`;
  return (
    <div className="flex items-center gap-3 px-4 pt-4 sm:px-5">
      <Link to={to} onPointerEnter={() => prefetch('/profile')} tabIndex={-1} aria-hidden><Avatar src={a.avatar_url} name={nameOf(a)} size={42} /></Link>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5"><Link to={to} className="truncate text-sm font-semibold hover:text-umurage-gold">{nameOf(a)}</Link>{a.verified && <Verified type={a.verified_type} />}
          {a.followed_by_me === false && user && user.id !== post.user_id && <button onClick={() => follow.mutate({ id: post.user_id, on: true })} className="ml-1 flex-shrink-0 rounded-lg px-1.5 text-xs font-semibold text-umurage-gold hover:bg-umurage-gold/10">Follow</button>}</div>
        <p className="flex items-center gap-1.5 truncate text-xs text-umurage-subtle"><time dateTime={post.created_at} title={new Date(post.created_at).toLocaleString()}>{timeAgo(post.created_at)}</time>{post.region && <><span>·</span><MapPin size={11} className="flex-shrink-0" /><span className="truncate">{post.region}</span></>}{!post.published && <span className="rounded bg-umurage-raised px-1.5 text-2xs">Only you</span>}</p>
      </div>
      <TypeBadge type={post.type} /><More post={post} onDeleted={onDeleted} />
    </div>
  );
};

export const PostActions: React.FC<{ post: Post; onComment: () => void; commentsOpen?: boolean }> = ({ post, onComment, commentsOpen }) => {
  const { user, openAuth } = useAuth(); const like = useToggleLike(), save = useToggleSave(); const [pop, setPop] = useState(0);
  const need = (f: (id: string) => void) => () => (user ? f(user.id) : openAuth('login'));
  const b = 'flex min-h-[42px] items-center gap-2 rounded-xl px-3 text-sm font-medium text-umurage-muted transition-colors duration-200 hover:bg-umurage-raised active:scale-95';
  return (
    <div className="flex items-center gap-1 px-2 py-1.5 sm:px-3">
      <button aria-pressed={post.liked_by_user} aria-label={post.liked_by_user ? 'Unlike' : 'Like'} onClick={need(id => { if (!post.liked_by_user) setPop(p => p + 1); like.mutate({ postId: post.id, userId: id, on: !post.liked_by_user }); })} className={cn(b, post.liked_by_user && 'text-rose-400')}><Heart key={pop} size={19} className={pop ? 'animate-pop' : ''} fill={post.liked_by_user ? 'currentColor' : 'none'} />{count(post.likes_count)}</button>
      <button aria-label="Comments" aria-expanded={commentsOpen} onClick={onComment} className={cn(b, commentsOpen && 'text-umurage-gold')}><MessageCircle size={19} />{count(post.comments_count)}</button>
      <button aria-label="Share" onClick={async () => { const r = await share(`/post/${post.id}`, post.title); if (r !== 'no') { countShare(post.id); if (r === 'copied') toast.success('Link copied.'); } }} className={b}><Share2 size={18} /><span className="hidden sm:inline">Share</span></button>
      <span className="ml-auto flex items-center gap-1 px-2 text-xs text-umurage-subtle" title="Views"><Eye size={14} />{count(post.views_count)}</span>
      <button aria-pressed={post.saved_by_user} aria-label={post.saved_by_user ? 'Remove from saved' : 'Save'} onClick={need(id => { save.mutate({ postId: post.id, userId: id, on: !post.saved_by_user }); if (!post.saved_by_user) toast.success('Saved. Find it in your profile.'); })} className={cn(b, '!px-2.5', post.saved_by_user && 'text-umurage-gold')}><Bookmark size={19} fill={post.saved_by_user ? 'currentColor' : 'none'} /></button>
    </div>
  );
};

export const PostMedia: React.FC<{ post: Post; full?: boolean }> = ({ post, full }) => {
  const [play, setPlay] = useState(false); const poster = post.thumbnail_url;
  if (post.type === 'video' && post.media_url) return play || full ? <video src={post.media_url} poster={poster || undefined} controls autoPlay={play} playsInline preload="metadata" className="max-h-[70vh] w-full bg-black" />
    : <button onClick={() => setPlay(true)} aria-label={`Play ${post.title}`} className="group relative block w-full">{poster ? <Picture src={poster} alt={post.title} className="aspect-video" /> : <div className="aspect-video bg-umurage-raised" />}
      <span className="absolute inset-0 flex items-center justify-center bg-black/20"><span className="flex h-14 w-14 items-center justify-center rounded-full bg-umurage-strong text-umurage-ongold shadow-lift transition-transform duration-200 group-hover:scale-110"><Play size={22} fill="currentColor" className="ml-0.5" /></span></span>
      {post.duration && <span className="absolute bottom-2 right-2 rounded-md bg-black/70 px-2 py-0.5 text-2xs font-medium text-white">{post.duration}</span>}</button>;
  if (post.type === 'audio' && post.media_url) return <div>{poster && <Picture src={poster} alt="" hideIfBroken className={full ? 'max-h-96' : 'aspect-[2/1]'} />}<div className="flex items-center gap-3 border-y border-umurage-border bg-umurage-surface px-4 py-3"><Mic size={18} className="flex-shrink-0 text-umurage-gold" /><audio src={post.media_url} controls preload="none" className="h-10 w-full" /></div></div>;
  const pic = post.type === 'image' ? post.media_url || poster : poster;
  return pic ? <Picture src={pic} alt={post.title} className={full ? 'max-h-[75vh]' : 'aspect-[4/3] max-h-[460px] w-full sm:aspect-[16/10]'} imgClassName={full ? '!h-auto max-h-[75vh] !object-contain' : ''} /> : null;
};

export const SoundLine: React.FC<{ post: Post }> = ({ post }) => { const { sound } = extractSoundFromTags(post.tags); return sound ? <p className="flex items-center gap-2 truncate text-xs font-medium text-umurage-gold"><Music size={14} className="flex-shrink-0" /> {sound.title}{sound.artist && `, ${sound.artist}`}</p> : null; };
export const PostTags: React.FC<{ post: Post; max?: number }> = ({ post, max = 4 }) => {
  const { cleanTags } = extractSoundFromTags(post.tags); if (!post.category && !cleanTags.length) return null;
  return <div className="flex flex-wrap items-center gap-1.5">{post.category && <Link to={`/library?category=${encodeURIComponent(post.category)}`} className="rounded-lg bg-umurage-raised px-2.5 py-1 text-xs text-umurage-muted hover:text-umurage-cream">{post.category}</Link>}{cleanTags.slice(0, max).map(t => <Link key={t} to={`/library?q=${encodeURIComponent(t)}`} className="px-1 text-xs text-umurage-gold hover:underline">#{t}</Link>)}</div>;
};

export const Comments: React.FC<{ post: Post; className?: string }> = ({ post, className }) => {
  const { user, openAuth } = useAuth(); const { data = [], isLoading, error, refetch } = useComments(post.id); const [text, setText] = useState('');
  const me = user ? { id: user.id, username: user.username, full_name: user.name, avatar_url: user.avatarUrl, verified: user.verified } : null; const add = useAddComment(me), del = useDeleteComment(post.id);
  const send = (e: React.FormEvent) => { e.preventDefault(); const c = text.trim(); if (!c) return; setText(''); add.mutate({ postId: post.id, content: c }, { onError: () => setText(c) }); };
  return (
    <div className={className}>
      {user ? <form onSubmit={send} className="mb-4 flex items-center gap-2.5"><Avatar src={user.avatarUrl} name={user.name} size={36} /><input className="field !rounded-full" value={text} onChange={e => setText(e.target.value)} maxLength={4000} placeholder="Write a comment" aria-label="Write a comment" /><button className="btn-gold !rounded-full !px-3" disabled={!text.trim()} aria-label="Send"><Send size={17} /></button></form>
        : <button onClick={() => openAuth('login')} className="btn-outline-gold mb-4 w-full">Sign in to comment</button>}
      {isLoading ? <Repeat n={2}><RowSkeleton /></Repeat> : error ? <button onClick={() => refetch()} className="w-full py-4 text-sm text-umurage-muted">The comments didn't load. <span className="text-umurage-gold">Try again</span></button> : !data.length ? <p className="py-4 text-center text-sm text-umurage-subtle">No comments yet. Yours could be the first.</p> : (
        <ul className="space-y-3">{data.map((c: Comment) => (
          <li key={c.id} className={cn('animate-fade-in group flex gap-2.5', c.sending && 'opacity-60')}><Link to={`/profile?user=${c.user_id}`}><Avatar src={c.author?.avatar_url} name={nameOf(c.author)} size={34} /></Link>
            <div className="min-w-0 flex-1"><div className="w-fit max-w-full rounded-2xl rounded-tl-md bg-umurage-raised px-3.5 py-2"><Link to={`/profile?user=${c.user_id}`} className="flex items-center gap-1 text-xs font-semibold hover:text-umurage-gold">{nameOf(c.author)}{c.author?.verified && <Verified size={13} />}</Link><p className="whitespace-pre-line break-words text-sm">{c.content}</p></div>
              <p className="mt-0.5 flex items-center gap-3 px-2 text-2xs text-umurage-subtle">{c.sending ? 'Sending' : timeAgo(c.created_at)}{!c.sending && user && (user.id === c.user_id || user.id === post.user_id || user.isAdmin) && <button onClick={() => del.mutate(c.id)} className="font-medium hover:text-red-400">Delete</button>}</p></div></li>))}</ul>)}
    </div>
  );
};

const ContentCard: React.FC<{ item: Post }> = ({ item }) => {
  const [open, setOpen] = useState(false); const go = useNavigate();
  return (
    <article className="umurage-card animate-fade-in overflow-visible" onPointerEnter={() => prefetch('/post/x')}>
      <PostHeader post={item} />
      <div className="px-4 pb-3 pt-3 sm:px-5">
        {item.title && <h2 className="text-lg font-semibold leading-snug"><Link to={`/post/${item.id}`} className="hover:text-umurage-gold">{item.title}</Link></h2>}
        {item.description && <div className="mt-1"><ReadMore text={item.description} /></div>}
        <SoundLine post={item} />
      </div>
      {item.type === 'video' || item.type === 'audio' ? <PostMedia post={item} /> : <div className="cursor-pointer" onClick={() => go(`/post/${item.id}`)}><PostMedia post={item} /></div>}
      {(item.type === 'book' || item.type === 'document') && item.media_url && <div className="px-4 pt-3 sm:px-5"><a href={item.media_url} target="_blank" rel="noopener noreferrer" className="btn-outline-gold w-full"><BookOpen size={16} /> Open the {item.type}</a></div>}
      <div className="px-4 pt-3 sm:px-5"><PostTags post={item} /></div>
      <PostActions post={item} onComment={() => setOpen(o => !o)} commentsOpen={open} />
      {open && <Comments post={item} className="animate-fade-in border-t border-umurage-border p-4 sm:px-5" />}
      {!open && item.comments_count > 2 && <button onClick={() => setOpen(true)} className="px-5 pb-4 text-sm text-umurage-subtle hover:text-umurage-cream">See {plural(item.comments_count, 'comment')}</button>}
    </article>
  );
};
export default React.memo(ContentCard);
