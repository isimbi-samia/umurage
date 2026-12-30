import React, { useEffect, useRef } from 'react';
import { FeedFilter, feedPosts, useFeed } from '@/hooks/usePosts';
import ContentCard from './ContentCard';
import { ErrorState, PostSkeleton, Repeat } from '@/components/common/Page';

/** Calls back a little before its place comes into view, so the next page is ready when you get there. */
export const NearEnd: React.FC<{ onNear: () => void; busy: boolean }> = ({ onNear, busy }) => {
  const ref = useRef<HTMLDivElement>(null), f = useRef(onNear); f.current = onNear;
  useEffect(() => { const el = ref.current; if (!el || busy) return; const o = new IntersectionObserver(e => e[0].isIntersecting && f.current(), { rootMargin: '900px' }); o.observe(el); return () => o.disconnect(); }, [busy]);
  return <div ref={ref} className="h-1" aria-hidden />;
};

/** A feed of posts that keeps loading as you scroll. */
const PostList: React.FC<{ filter: FeedFilter; empty: React.ReactNode }> = ({ filter, empty }) => {
  const q = useFeed(filter); const posts = feedPosts(q.data);
  if (q.isLoading) return <Repeat n={3} className="space-y-5"><PostSkeleton /></Repeat>;
  if (q.error && !posts.length) return <ErrorState title="The posts didn't load" error={q.error} onRetry={() => q.refetch()} busy={q.isRefetching} />;
  if (!posts.length) return <>{empty}</>;
  return (
    <div className="space-y-5">
      {posts.map(p => <ContentCard key={p.id} item={p} />)}
      {q.hasNextPage && !q.isFetchNextPageError && <NearEnd busy={q.isFetchingNextPage} onNear={() => q.fetchNextPage()} />}
      {q.isFetchingNextPage && <PostSkeleton />}
      {q.isFetchNextPageError && <button className="btn-outline-gold w-full" onClick={() => q.fetchNextPage()}>More posts didn't load. Try again</button>}
      {!q.hasNextPage && posts.length > 4 && <p className="py-6 text-center text-sm text-umurage-subtle">You've seen everything here. Murakoze!</p>}
    </div>
  );
};
export default PostList;
