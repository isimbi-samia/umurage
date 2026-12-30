import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Eye, Music, Pause, Play, Plus, Trash2, X } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { countView } from '@/hooks/usePosts';
import { markSeen, UserStoriesGroup, useDeleteStory, useStoriesGroupedByUser } from '@/hooks/useStories';
import { extractSoundFromCaption } from '@/lib/soundMetadata';
import { Avatar } from '@/components/common/Avatar';
import { Confirm, Skeleton } from '@/components/common/Page';
import { nameOf, plural, timeAgo } from '@/lib/format';
import { cn } from '@/lib/utils';

const SECONDS = 6;
/** Full-screen stories: tap the sides to move, hold to pause, arrows and Escape on a computer. */
export const GroupedStoryViewer: React.FC<{ userGroups: UserStoriesGroup[]; initialGroupIdx: number; initialStoryIdx?: number; onClose: () => void }> = ({ userGroups, initialGroupIdx, initialStoryIdx = 0, onClose }) => {
  const { user } = useAuth(); const del = useDeleteStory();
  // The order stays as it was when opened, even if new stories arrive meanwhile.
  const [groups, setGroups] = useState(userGroups); const [at, setAt] = useState<[number, number]>([initialGroupIdx, initialStoryIdx]);
  const [held, setHeld] = useState(false), [paused, setPaused] = useState(false), [ask, setAsk] = useState(false), [len, setLen] = useState<number | null>(null);
  const media = useRef<HTMLVideoElement | HTMLAudioElement | null>(null), music = useRef<HTMLAudioElement>(null), downAt = useRef(0);
  const [g, s] = at, group = groups[g], story = group?.stories[s]; const stop = held || paused || ask;
  const isVideo = story?.type === 'video', isAudio = story?.type === 'audio'; const { cleanCaption, sound } = extractSoundFromCaption(story?.caption);

  const next = useCallback(() => { setLen(null); setAt(([a, b]) => (b + 1 < (groups[a]?.stories.length ?? 0) ? [a, b + 1] : [a + 1, 0])); }, [groups]);
  const prev = useCallback(() => { setLen(null); setAt(([a, b]) => (b > 0 ? [a, b - 1] : a > 0 ? [a - 1, groups[a - 1].stories.length - 1] : [a, 0])); }, [groups]);
  useEffect(() => { if (!story) onClose(); }, [story, onClose]);
  useEffect(() => { if (!story) return; markSeen(story.id); countView('story', story.id); }, [story?.id]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { for (const el of [media.current, music.current]) if (el) { if (stop) el.pause(); else el.play().catch(() => {}); } }, [stop, story?.id]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (ask) return; if (e.key === 'Escape') onClose(); else if (e.key === 'ArrowRight') next(); else if (e.key === 'ArrowLeft') prev(); else if (e.key === ' ') { e.preventDefault(); setPaused(p => !p); } };
    const old = document.body.style.overflow; document.body.style.overflow = 'hidden'; document.addEventListener('keydown', key);
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = old; };
  }, [next, prev, onClose, ask]);
  if (!story) return null;

  const remove = () => del.mutate(story.id, { onSuccess: () => { setAsk(false); setLen(null); const left = groups.map((x, i) => (i === g ? { ...x, stories: x.stories.filter(y => y.id !== story.id) } : x)); if (!left[g].stories.length) { left.splice(g, 1); setAt([g, 0]); } else if (s >= left[g].stories.length) setAt([g, left[g].stories.length - 1]); setGroups(left); } });
  const press = { onPointerDown: () => { downAt.current = Date.now(); setHeld(true); }, onPointerUp: () => setHeld(false), onPointerLeave: () => setHeld(false), onPointerCancel: () => setHeld(false) };
  const tap = (f: () => void) => () => { if (Date.now() - downAt.current < 350) f(); };
  const side = 'absolute top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/25 sm:flex';
  const seconds = isVideo || isAudio ? len : SECONDS;
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`Stories from ${nameOf(group.author)}`} className="animate-fade-in fixed inset-0 z-[90] flex items-center justify-center bg-black/95 text-white">
      {(g > 0 || s > 0) && <button onClick={prev} className={cn(side, 'left-4')} aria-label="Previous"><ChevronLeft size={22} /></button>}
      <button onClick={next} className={cn(side, 'right-4')} aria-label="Next"><ChevronRight size={22} /></button>
      <div className="relative h-full w-full overflow-hidden bg-neutral-950 sm:h-[92vh] sm:max-w-[430px] sm:rounded-3xl">
        {isVideo ? <video key={story.id} ref={media as any} src={story.media_url} autoPlay playsInline muted={!!sound?.muteOriginalAudio} onLoadedMetadata={e => setLen(e.currentTarget.duration)} onEnded={next} onError={() => setLen(SECONDS)} className="absolute inset-0 h-full w-full object-contain" />
          : isAudio ? <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-b from-[#3a220d] to-[#120a04]"><span className="flex h-28 w-28 items-center justify-center rounded-full bg-umurage-strong text-umurage-ongold"><Music size={44} /></span><audio key={story.id} ref={media as any} src={story.media_url} autoPlay onLoadedMetadata={e => setLen(isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 30)} onEnded={next} /></div>
            : <img key={story.id} src={story.media_url} alt={cleanCaption || 'Story'} className="absolute inset-0 h-full w-full object-contain" />}
        {sound && <audio key={'m' + story.id} ref={music} src={sound.url} autoPlay loop />}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/60" />
        <button className="absolute inset-y-0 left-0 w-1/3 touch-manipulation" aria-label="Previous story" {...press} onClick={tap(prev)} /><button className="absolute inset-y-0 right-0 w-2/3 touch-manipulation" aria-label="Next story" {...press} onClick={tap(next)} />
        <div className="absolute inset-x-3 top-3 z-10">
          <div className="flex gap-1">{group.stories.map((x, i) => <span key={x.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/30">{i < s ? <span className="block h-full bg-white" /> : i === s && seconds ? <span key={story.id + seconds} className="story-fill block h-full bg-white" style={{ animationDuration: `${seconds}s`, animationPlayState: stop ? 'paused' : 'running' }} onAnimationEnd={() => { if (!isVideo && !isAudio) next(); }} /> : null}</span>)}</div>
          <div className="mt-3 flex items-center gap-2.5"><Link to={`/profile?user=${group.user_id}`} onClick={onClose} className="flex min-w-0 flex-1 items-center gap-2.5"><Avatar src={group.author.avatar_url} name={nameOf(group.author)} size={38} /><span className="min-w-0"><span className="block truncate text-sm font-semibold">{nameOf(group.author)}</span><span className="block text-xs text-white/75">{timeAgo(story.created_at)}</span></span></Link>
            {[[paused ? 'Play' : 'Pause', paused ? Play : Pause, () => setPaused(p => !p)], ...(user?.id === story.user_id ? [['Delete', Trash2, () => setAsk(true)]] : []), ['Close', X, onClose]].map(([label, I, f]: any) => <button key={label} aria-label={label} onClick={f} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/15"><I size={19} /></button>)}</div>
        </div>
        <div className="pointer-events-none absolute inset-x-5 bottom-6 z-10 space-y-2 text-center">{cleanCaption && <p className="text-[15px] leading-snug drop-shadow">{cleanCaption}</p>}{sound && <p className="mx-auto flex w-fit max-w-full items-center gap-1.5 truncate rounded-full bg-black/50 px-3 py-1 text-xs"><Music size={12} /> {sound.title}</p>}{user?.id === story.user_id && <p className="flex items-center justify-center gap-1.5 text-xs text-white/75"><Eye size={13} /> {plural(story.views, 'view')}</p>}</div>
      </div>
      {ask && <Confirm title="Delete this story?" busy={del.isPending} onClose={() => setAsk(false)} onYes={remove} />}
    </div>, document.body);
};

const StoriesBar: React.FC = () => {
  const { user } = useAuth(); const { data: groups, isLoading } = useStoriesGroupedByUser(); const [open, setOpen] = useState<number | null>(null); const [, again] = useState(0);
  const close = useCallback(() => { setOpen(null); again(n => n + 1); }, []);
  const ring = 'rounded-full p-[3px] transition-transform duration-200 group-hover:scale-105 group-active:scale-95';
  return (
    <section aria-label="Stories">
      <div className="scrollbar-hide -mx-4 flex gap-3.5 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6">
        <Link to="/upload?type=story" className="group flex w-[72px] flex-shrink-0 flex-col items-center gap-1.5 text-center"><span className={cn(ring, 'relative border-2 border-dashed border-umurage-gold/50 !p-[2px]')}><Avatar src={user?.avatarUrl} name={user?.name} size={58} /><span className="absolute -bottom-0.5 -right-0.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-umurage-bg bg-umurage-strong text-umurage-ongold"><Plus size={14} strokeWidth={3} /></span></span><span className="w-full truncate text-xs text-umurage-muted">Add yours</span></Link>
        {isLoading && Array.from({ length: 5 }, (_, i) => <div key={i} className="flex w-[72px] flex-shrink-0 flex-col items-center gap-2"><Skeleton className="h-[64px] w-[64px] !rounded-full" /><Skeleton className="h-2.5 w-12" /></div>)}
        {groups.map((g, i) => <button key={g.user_id} onClick={() => setOpen(i)} className="group flex w-[72px] flex-shrink-0 flex-col items-center gap-1.5"><span className={ring} style={{ background: g.seen ? 'rgb(var(--line))' : 'conic-gradient(from 210deg, rgb(var(--strong)), rgb(var(--gold)), #a8431f, rgb(var(--strong)))' }}><span className="block rounded-full bg-umurage-bg p-[2px]"><Avatar src={g.author.avatar_url} name={nameOf(g.author)} size={56} className="block" /></span></span><span className="w-full truncate text-center text-xs text-umurage-muted">{g.user_id === user?.id ? 'You' : nameOf(g.author).split(' ')[0]}</span></button>)}
        {!isLoading && !groups.length && <p className="flex items-center text-sm text-umurage-subtle">No stories right now. They stay up for 24 hours.</p>}
      </div>
      {open !== null && groups[open] && <GroupedStoryViewer userGroups={groups} initialGroupIdx={open} onClose={close} />}
    </section>
  );
};
export default StoriesBar;
