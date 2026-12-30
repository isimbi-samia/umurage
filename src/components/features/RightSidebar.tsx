import React from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Flame, MapPin, Users } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useFollowing, useSuggestedPeople, useToggleFollow, useUpcomingEvents } from '@/hooks/useFollow';
import { useTrending } from '@/hooks/usePosts';
import { Avatar, Verified } from '@/components/common/Avatar';
import { Picture, Repeat, RowSkeleton } from '@/components/common/Page';
import { nameOf, plural } from '@/lib/format';
import { prefetch } from '@/routes';
import { cn } from '@/lib/utils';

const Box: React.FC<{ icon: React.ElementType; title: string; more?: string; children: React.ReactNode }> = ({ icon: I, title, more, children }) => (
  <section className="umurage-card p-4"><div className="mb-2 flex items-center justify-between"><h2 className="flex items-center gap-2 text-sm font-semibold"><I size={16} className="text-umurage-gold" /> {title}</h2>{more && <Link to={more} className="text-xs font-medium text-umurage-gold hover:underline">See all</Link>}</div>{children}</section>
);
export const FollowButton: React.FC<{ id: string; className?: string }> = ({ id, className }) => {
  const { t } = useLanguage(); const { data } = useFollowing(); const f = useToggleFollow(); const on = !!data?.has(id);
  return <button aria-pressed={on} disabled={!data} onClick={e => { e.preventDefault(); e.stopPropagation(); f.mutate({ id, on: !on }); }} className={cn(on ? 'btn-outline-gold' : 'btn-gold', '!min-h-[36px] flex-shrink-0 !px-3.5 !py-1 text-xs', className)}>{on ? t('following.btn') : t('follow')}</button>;
};

const RightSidebar: React.FC = () => {
  const trend = useTrending(), people = useSuggestedPeople(), events = useUpcomingEvents(3);
  const row = '-mx-2 flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-umurage-raised';
  const none = (t: string) => <p className="py-3 text-sm text-umurage-subtle">{t}</p>;
  return (
    <aside className="space-y-5" aria-label="More to see">
      <Box icon={Flame} title="Popular now" more="/?tab=popular">
        {trend.isLoading ? <Repeat n={3}><RowSkeleton /></Repeat> : !trend.data?.length ? none('The most read posts will show here.') : trend.data.slice(0, 4).map((p, i) => (
          <Link key={p.id} to={`/post/${p.id}`} onPointerEnter={() => prefetch('/post/x')} className={row}><span className="w-4 flex-shrink-0 text-center font-cinzel text-base font-bold text-umurage-gold">{i + 1}</span>
            <span className="min-w-0 flex-1"><span className="line-clamp-2 text-sm font-medium leading-snug">{p.title || p.description || 'Post'}</span><span className="text-xs text-umurage-subtle">{plural(p.views_count, 'view')} · {plural(p.likes_count, 'like')}</span></span>
            <Picture src={p.thumbnail_url || (p.type === 'image' ? p.media_url : null)} hideIfBroken className="h-11 w-14 flex-shrink-0 rounded-lg" /></Link>))}
      </Box>
      <Box icon={Users} title="People to follow">
        {people.isLoading ? <Repeat n={3}><RowSkeleton /></Repeat> : !people.data?.length ? none('New members will show here.') : people.data.map(p => (
          <Link key={p.id} to={`/profile?user=${p.id}`} className={row}><Avatar src={p.avatar_url} name={nameOf(p)} size={38} /><span className="min-w-0 flex-1"><span className="flex items-center gap-1"><span className="truncate text-sm font-medium">{nameOf(p)}</span>{p.verified && <Verified type={p.verified_type} size={14} />}</span><span className="block truncate text-xs text-umurage-subtle">{plural(p.followers_count || 0, 'follower')}</span></span><FollowButton id={p.id} /></Link>))}
      </Box>
      <Box icon={CalendarDays} title="Coming up" more="/cultural-events">
        {events.isLoading ? <Repeat n={2}><RowSkeleton /></Repeat> : !events.data?.length ? none('No events are planned yet.') : events.data.map(e => { const d = new Date(e.start_date); return (
          <Link key={e.id} to={`/cultural-events?id=${e.id}`} className={row}><span className="flex h-12 w-12 flex-shrink-0 flex-col items-center justify-center rounded-xl bg-umurage-gold/10 leading-none text-umurage-gold"><span className="text-base font-bold">{d.getDate()}</span><span className="mt-0.5 text-2xs">{d.toLocaleDateString(undefined, { month: 'short' })}</span></span>
            <span className="min-w-0"><span className="line-clamp-1 text-sm font-medium">{e.title}</span>{e.location && <span className="flex items-center gap-1 truncate text-xs text-umurage-subtle"><MapPin size={11} /> {e.location}</span>}</span></Link>); })}
      </Box>
      <p className="px-2 text-xs text-umurage-subtle">Umurage Hub © {new Date().getFullYear()}</p>
    </aside>
  );
};
export default RightSidebar;
