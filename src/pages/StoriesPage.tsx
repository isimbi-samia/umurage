import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Clapperboard, Music, Play, Plus } from 'lucide-react';
import { useStoriesGroupedByUser } from '@/hooks/useStories';
import { GroupedStoryViewer } from '@/components/features/StoriesBar';
import { extractSoundFromCaption } from '@/lib/soundMetadata';
import { useLanguage } from '@/contexts/LanguageContext';
import { Avatar } from '@/components/common/Avatar';
import { EmptyState, ErrorState, PageHeader, Repeat, Skeleton } from '@/components/common/Page';
import { nameOf, plural, timeAgo } from '@/lib/format';

const StoriesPage: React.FC = () => {
  const { t } = useLanguage(); const { data: groups, isLoading, error, refetch } = useStoriesGroupedByUser(); const [open, setOpen] = useState<number | null>(null);
  const add = <Link to="/upload?type=story" className="btn-gold"><Plus size={17} /> Add a story</Link>;
  return (
    <div className="animate-fade-in">
      <PageHeader icon={<Clapperboard size={24} />} title={t('nav.stories')} text="Moments from the community. Each one stays up for 24 hours." actions={add} />
      {isLoading ? <Repeat n={6} className="grid grid-cols-2 gap-4 sm:grid-cols-3"><Skeleton className="aspect-[9/14] !rounded-2xl" /></Repeat> : error ? <ErrorState error={error} onRetry={refetch} /> : !groups.length ? <EmptyState icon={<Clapperboard size={24} />} title="No stories right now" text="Share a photo or a short video from your day." action={add} /> : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {groups.map((g, i) => { const s = g.stories[g.stories.length - 1]; const { cleanCaption } = extractSoundFromCaption(s.caption); return (
            <button key={g.user_id} onClick={() => setOpen(i)} className="card-link group relative aspect-[9/14] overflow-hidden rounded-2xl border border-umurage-border bg-umurage-raised text-left text-white">
              {s.type === 'video' ? <video src={`${s.media_url}#t=0.5`} preload="metadata" muted playsInline className="h-full w-full object-cover" /> : s.type === 'audio' ? <span className="flex h-full items-center justify-center bg-gradient-to-b from-[#3a220d] to-[#120a04]"><Music size={40} /></span> : <img src={s.media_url} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />}
              <span className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/40" />
              <span className="absolute left-3 top-3 rounded-full p-[2px]" style={{ background: g.seen ? 'rgb(255 255 255 / .4)' : 'rgb(var(--strong))' }}><Avatar src={g.author.avatar_url} name={nameOf(g.author)} size={36} className="block" /></span>
              {s.type === 'video' && <Play size={18} fill="currentColor" className="absolute right-3 top-3" />}
              <span className="absolute inset-x-3 bottom-3"><span className="block truncate text-sm font-semibold">{nameOf(g.author)}</span>{cleanCaption && <span className="line-clamp-2 text-xs text-white/85">{cleanCaption}</span>}<span className="mt-0.5 block text-2xs text-white/70">{plural(g.stories.length, 'story', 'stories')} · {timeAgo(s.created_at)}</span></span>
            </button>); })}
        </div>)}
      {open !== null && groups[open] && <GroupedStoryViewer userGroups={groups} initialGroupIdx={open} onClose={() => setOpen(null)} />}
    </div>
  );
};
export default StoriesPage;
