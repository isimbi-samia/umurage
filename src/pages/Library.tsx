import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BookOpen, ExternalLink, SearchX, UploadCloud } from 'lucide-react';
import { countView, feedPosts, useFeed } from '@/hooks/usePosts';
import { useLanguage } from '@/contexts/LanguageContext';
import { db } from '@/lib/db';
import { CATEGORIES } from '@/lib/lists';
import { NearEnd } from '@/components/features/PostList';
import PostTile from '@/components/features/PostTile';
import SearchBox from '@/components/common/SearchBox';
import { Tabs } from '@/components/common/Glide';
import { CardSkeleton, EmptyState, ErrorState, PageHeader, Repeat } from '@/components/common/Page';

interface Book { id: string; title: string; description: string | null; category: string | null; type: string; media_url: string | null; file_url: string | null; thumbnail_url: string | null; author: string | null; year_created: number | null }
const TYPES = [['', 'All'], ['book', 'Books'], ['article', 'Articles'], ['video', 'Videos'], ['audio', 'Audio'], ['image', 'Pictures'], ['document', 'Documents']] as const;
const like = (s: string) => `%${s.replace(/[%_\\]/g, '\\$&')}%`;

const Library: React.FC = () => {
  const { t } = useLanguage(); const [params, setParams] = useSearchParams(); const q = params.get('q') || '', category = params.get('category') || '', type = params.get('type') || '';
  const set = (k: string, v: string) => setParams(o => { const n = new URLSearchParams(o); if (v) n.set(k, v); else n.delete(k); return n; }, { replace: true });
  const feed = useFeed({ tab: q ? undefined : 'recent', q: q || undefined, category: category || undefined, type: type || undefined, limit: 18 }); const posts = feedPosts(feed.data);
  const shelf = useQuery<Book[]>({ queryKey: ['library', q, category, type], staleTime: 120_000, queryFn: async () => { let b = db.from<Book>('library_items').select().order('created_at', { ascending: false }).limit(60); if (category) b = b.eq('category', category); if (type) b = b.eq('type', type); if (q) b = b.or([['title', 'ilike', like(q)], ['author', 'ilike', like(q)], ['description', 'ilike', like(q)]]); const { data, error } = await b; if (error) throw new Error(error.message); return data || []; } });
  const books = shelf.data || []; const any = !!(q || category || type); const cats = category && !CATEGORIES.includes(category) ? [category, ...CATEGORIES] : CATEGORIES;
  return (
    <div className="animate-fade-in">
      <PageHeader icon={<BookOpen size={24} />} title={t('nav.library')} text="Everything the community has shared: books, films, songs, pictures and writing." actions={<Link to="/upload" className="btn-gold"><UploadCloud size={17} /> Share something</Link>} />
      <div className="mb-6 space-y-3"><div className="flex flex-col gap-3 sm:flex-row"><SearchBox value={q} onChange={v => set('q', v)} label="Search the library" className="flex-1" /><select aria-label="Subject" value={category} onChange={e => set('category', e.target.value)} className="field cursor-pointer sm:!w-52"><option value="">Every subject</option>{cats.map(c => <option key={c}>{c}</option>)}</select></div>
        <Tabs label="Kind" value={type} onChange={v => set('type', v)} size="sm" items={TYPES.map(([key, label]) => ({ key: key as string, label }))} /></div>
      {books.length > 0 && <section className="mb-7"><h2 className="mb-3 font-semibold">From the shelf</h2><div className="scrollbar-hide -mx-4 flex gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">{books.map(b => { const url = b.file_url || b.media_url; return <a key={b.id} href={url || undefined} target="_blank" rel="noopener noreferrer" onClick={() => countView('library', b.id)} className="umurage-card card-link flex w-64 flex-shrink-0 gap-3 p-3"><span className="flex h-20 w-14 flex-shrink-0 items-center justify-center overflow-hidden rounded-lg bg-umurage-raised text-umurage-gold">{b.thumbnail_url ? <img src={b.thumbnail_url} alt="" className="h-full w-full object-cover" /> : <BookOpen size={20} />}</span><span className="min-w-0"><span className="line-clamp-2 text-sm font-semibold leading-snug">{b.title}</span><span className="block truncate text-xs text-umurage-muted">{[b.author, b.year_created].filter(Boolean).join(', ')}</span>{url && <span className="mt-1 flex items-center gap-1 text-xs text-umurage-gold"><ExternalLink size={12} /> Open</span>}</span></a>; })}</div></section>}
      {feed.isLoading ? <Repeat n={8} className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4"><CardSkeleton /></Repeat> : feed.error && !posts.length ? <ErrorState error={feed.error} onRetry={() => feed.refetch()} busy={feed.isRefetching} />
        : !posts.length ? !books.length && (any ? <EmptyState icon={<SearchX size={24} />} title="Nothing found" text={q ? `Nothing matches "${q}" here.` : 'Nothing has been shared here yet.'} action={<button className="btn-outline-gold" onClick={() => setParams({}, { replace: true })}>Show everything</button>} /> : <EmptyState icon={<BookOpen size={24} />} title="The library is empty" text="Share the first book, picture or story." action={<Link to="/upload" className="btn-gold">Share something</Link>} />)
          : <><div className={`grid grid-cols-2 gap-3 transition-opacity duration-200 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 ${feed.isPlaceholderData ? 'opacity-60' : ''}`}>{posts.map(p => <PostTile key={p.id} post={p} />)}</div>{feed.hasNextPage && !feed.isFetchNextPageError && <NearEnd busy={feed.isFetchingNextPage} onNear={() => feed.fetchNextPage()} />}{feed.isFetchingNextPage && <Repeat n={4} className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4"><CardSkeleton /></Repeat>}{feed.isFetchNextPageError && <button className="btn-outline-gold mt-4 w-full" onClick={() => feed.fetchNextPage()}>More didn't load. Try again</button>}</>}
    </div>
  );
};
export default Library;
