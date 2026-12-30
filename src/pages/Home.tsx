import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowUp, Compass, ImagePlus, Mic, PenLine } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { useLive } from '@/hooks/useNotifications';
import { FeedFilter } from '@/hooks/usePosts';
import StoriesBar from '@/components/features/StoriesBar';
import PostList from '@/components/features/PostList';
import { Avatar } from '@/components/common/Avatar';
import { Tabs } from '@/components/common/Glide';
import { EmptyState } from '@/components/common/Page';

type Tab = NonNullable<FeedFilter['tab']>;
const Home: React.FC = () => {
  const { t } = useLanguage(); const { user } = useAuth(); const [q, setQ] = useSearchParams(); const qc = useQueryClient(); const { data: live } = useLive();
  const tab = (['foryou', 'following', 'popular', 'recent'].includes(q.get('tab') || '') ? q.get('tab') : 'foryou') as Tab;
  const [since, setSince] = useState<string | null | undefined>(undefined);
  useEffect(() => { if (live && since === undefined) setSince(live.posts_at); }, [live, since]);
  const fresh = !!live && since !== undefined && live.posts_at !== since && !!live.posts_at && (!since || live.posts_at > since);
  const refresh = () => { setSince(live?.posts_at); qc.resetQueries({ queryKey: ['posts', { tab }] }); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const quick = 'btn-quiet !px-2.5 text-xs';
  return (
    <div>
      <h1 className="sr-only">Umurage Hub</h1>
      <StoriesBar />
      <div className="umurage-card my-5 p-3.5">
        <div className="flex items-center gap-3"><Avatar src={user?.avatarUrl} name={user?.name} size={42} /><Link to="/upload?type=article" className="flex h-11 flex-1 items-center rounded-full border border-umurage-border bg-umurage-surface px-4 text-sm text-umurage-subtle transition-colors hover:border-umurage-gold/40">Share a story, a song, a memory</Link></div>
        <div className="mt-2 flex justify-around"><Link to="/upload?type=image" className={quick}><ImagePlus size={17} className="text-umurage-gold" /> Photo or video</Link><Link to="/oral-history?record=1" className={quick}><Mic size={17} className="text-umurage-gold" /> Record</Link><Link to="/upload?type=article" className={quick}><PenLine size={17} className="text-umurage-gold" /> Write</Link></div>
      </div>
      <Tabs label="Which posts" className="mb-5" value={tab} onChange={k => setQ(k === 'foryou' ? {} : { tab: k }, { replace: true })}
        items={[{ key: 'foryou', label: t('feed.forYou') }, { key: 'following', label: t('feed.following') }, { key: 'recent', label: t('feed.latest') }, { key: 'popular', label: t('feed.popular') }]} />
      {fresh && <button onClick={refresh} className="btn-gold animate-fade-in sticky top-20 z-20 mx-auto mb-4 flex !rounded-full shadow-lift"><ArrowUp size={16} /> New posts</button>}
      <PostList key={tab} filter={{ tab }} empty={tab === 'following'
        ? <EmptyState icon={<Compass size={24} />} title={t('feed.noFollowing')} text="Follow a few people and their posts will show here." action={<button className="btn-gold" onClick={() => setQ({ tab: 'popular' })}>See popular posts</button>} />
        : <EmptyState icon={<Compass size={24} />} title={t('feed.noPosts')} text="Share a photo, a proverb or a memory to start the collection." action={<Link to="/upload" className="btn-gold">Share the first one</Link>} />} />
    </div>
  );
};
export default Home;
