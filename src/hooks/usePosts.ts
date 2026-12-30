import { InfiniteData, QueryClient, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api, withMedia } from '@/lib/api';
import { db } from '@/lib/db';

export interface PostAuthor { id: string; username: string | null; full_name?: string | null; avatar_url: string | null; verified: boolean; verified_type?: string | null; role?: string; bio?: string | null; followers_count?: number; followed_by_me?: boolean }
export interface Post {
  id: string; user_id: string; type: 'video' | 'article' | 'audio' | 'book' | 'image' | 'document'; title: string; description: string | null; thumbnail_url: string | null; media_url: string | null;
  duration: string | null; category: string | null; region: string | null; tags: string[] | null; views: number; views_count: number; likes_count: number; comments_count: number; shares_count: number;
  published: boolean; created_at: string; author: PostAuthor; liked_by_user: boolean; saved_by_user: boolean;
}
export interface FeedFilter { tab?: 'foryou' | 'following' | 'popular' | 'recent'; type?: string; category?: string; region?: string; user?: string; saved?: boolean; q?: string; limit?: number }
interface FeedPage { posts: Post[]; next: string | null }

const feedPath = (f: FeedFilter, cursor: string | null) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) if (v) p.set(k, v === true ? '1' : String(v));
  if (cursor) p.set('cursor', cursor);
  return `feed.php?${p}`;
};

/** Posts, a page at a time. Every answer already holds the author and whether you liked or saved each post. */
export function useFeed(f: FeedFilter, enabled = true) {
  return useInfiniteQuery<FeedPage, Error, InfiniteData<FeedPage>, unknown[], string | null>({
    queryKey: ['posts', f], enabled, initialPageParam: null, getNextPageParam: l => l.next ?? undefined, staleTime: 60_000,
    queryFn: async ({ pageParam, signal }) => { const r = await api<FeedPage>(feedPath(f, pageParam), undefined, signal); withMedia(r.posts); return r; },
  });
}
export const feedPosts = (d?: InfiniteData<FeedPage>): Post[] => { const seen = new Set<string>(); return (d?.pages ?? []).flatMap(p => p.posts).filter(p => !seen.has(p.id) && seen.add(p.id)); };

export function usePost(id?: string) {
  const qc = useQueryClient();
  return useQuery<Post>({
    queryKey: ['post', id], enabled: !!id, staleTime: 60_000,
    // Opened from a list: show what is already here straight away, and check it in the background.
    placeholderData: () => { for (const [, d] of qc.getQueriesData<InfiniteData<FeedPage>>({ queryKey: ['posts'] })) for (const pg of d?.pages ?? []) { const p = pg.posts.find(x => x.id === id); if (p) return p; } return undefined; },
    queryFn: async () => {
      const { data: post, error } = await db.from<any>('posts').select().eq('id', id).single();
      if (error) throw Object.assign(new Error(error.message), { code: error.code });
      const [a, l, s] = await Promise.all([db.from('public_profiles').select().eq('id', post.user_id).maybeSingle(), db.from('likes').select('post_id').eq('post_id', id), db.from('saves').select('post_id').eq('post_id', id)]);
      return { ...post, author: a.data || { id: post.user_id, username: null, avatar_url: null, verified: false }, liked_by_user: !!l.data?.length, saved_by_user: !!s.data?.length };
    },
  });
}

/** Change one post everywhere it is shown. */
function patchPost(qc: QueryClient, id: string, change: (p: Post) => Post) {
  qc.setQueriesData<InfiniteData<FeedPage>>({ queryKey: ['posts'] }, d => d?.pages ? { ...d, pages: d.pages.map(pg => ({ ...pg, posts: pg.posts.map(p => (p.id === id ? change(p) : p)) })) } : d);
  qc.setQueryData<Post>(['post', id], p => (p ? change(p) : p));
}

/** Like or save. The page changes at once; if the server says no, it changes back. */
function useMark(table: 'likes' | 'saves') {
  const qc = useQueryClient();
  const flag = table === 'likes' ? 'liked_by_user' : 'saved_by_user';
  const set = (on: boolean) => (p: Post): Post => (p[flag] === on ? p : { ...p, [flag]: on, ...(table === 'likes' ? { likes_count: Math.max(0, p.likes_count + (on ? 1 : -1)) } : {}) });
  return useMutation({
    mutationKey: [table],
    mutationFn: async ({ postId, userId, on }: { postId: string; userId: string; on: boolean }) => {
      const r = on ? await db.from(table).insert({ post_id: postId }) : await db.from(table).delete().eq('post_id', postId).eq('user_id', userId);
      if (r.error) throw new Error(r.error.message);
    },
    onMutate: ({ postId, on }) => patchPost(qc, postId, set(on)),
    onError: (e: Error, { postId, on }) => { patchPost(qc, postId, set(!on)); toast.error(e.message); },
    onSuccess: () => { if (table === 'saves') qc.invalidateQueries({ queryKey: ['posts'], refetchType: 'none', predicate: q => !!(q.queryKey[1] as FeedFilter)?.saved }); },
  });
}
export const useToggleLike = () => useMark('likes');
export const useToggleSave = () => useMark('saves');

/** Tell the server someone opened this. It counts once per person. */
export const countView = (type: 'post' | 'story' | 'topic' | 'library', id: string) => { api('view.php', { type, id }).catch(() => {}); };
export const countShare = (id: string) => { api('view.php', { type: 'post', id, shared: true }).catch(() => {}); };

export function useCreatePost() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (post: Partial<Post> & { type: string; title: string }) => {
      const { data, error } = await db.from<Post>('posts').insert({ published: true, ...post }).select().single();
      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: d => { for (const k of ['posts', 'trending', 'library', 'oral-history']) qc.invalidateQueries({ queryKey: [k] }); qc.invalidateQueries({ queryKey: ['profile', d.user_id] }); },
  });
}
export function useDeletePost() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { const { data, error } = await db.from('posts').delete().eq('id', id); if (error) throw new Error(error.message); if (!data?.length) throw new Error('That post couldn\'t be deleted.'); },
    onSuccess: (_d, id) => {
      qc.setQueriesData<InfiniteData<FeedPage>>({ queryKey: ['posts'] }, d => d?.pages ? { ...d, pages: d.pages.map(pg => ({ ...pg, posts: pg.posts.filter(p => p.id !== id) })) } : d);
      for (const k of ['trending', 'profile', 'library']) qc.invalidateQueries({ queryKey: [k] });
      toast.success('Post deleted.');
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export interface Comment { id: string; post_id: string; user_id: string; content: string; created_at: string; author?: PostAuthor; sending?: boolean }
export function useComments(postId?: string) {
  return useQuery<Comment[]>({
    queryKey: ['comments', postId], enabled: !!postId, staleTime: 30_000,
    queryFn: async () => { const { data, error } = await db.from<Comment>('comments').select().eq('post_id', postId).order('created_at'); if (error) throw new Error(error.message); return withAuthors(data); },
  });
}
export function useAddComment(me: PostAuthor | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ postId, content }: { postId: string; content: string }) => { const { data, error } = await db.from<Comment>('comments').insert({ post_id: postId, content }).select().single(); if (error) throw new Error(error.message); return data; },
    onMutate: async ({ postId, content }) => {
      await qc.cancelQueries({ queryKey: ['comments', postId] });   // an answer still on its way would wipe out the new comment
      const id = `new-${Date.now()}`;
      if (me) qc.setQueryData<Comment[]>(['comments', postId], l => [...(l ?? []), { id, post_id: postId, user_id: me.id, content, created_at: new Date().toISOString(), author: me, sending: true }]);
      patchPost(qc, postId, p => ({ ...p, comments_count: p.comments_count + 1 }));
      return { id };
    },
    onSuccess: (d, { postId }, c) => { qc.setQueryData<Comment[]>(['comments', postId], l => l?.map(x => (x.id === c?.id ? { ...d, author: me! } : x))); },
    onSettled: (_d, _e, { postId }) => { qc.invalidateQueries({ queryKey: ['comments', postId] }); },
    onError: (e: Error, { postId }, c) => { qc.setQueryData<Comment[]>(['comments', postId], l => l?.filter(x => x.id !== c?.id)); patchPost(qc, postId, p => ({ ...p, comments_count: Math.max(0, p.comments_count - 1) })); toast.error(e.message); },
  });
}
export function useDeleteComment(postId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { const { data, error } = await db.from('comments').delete().eq('id', id); if (error || !data?.length) throw new Error(error?.message || 'That comment couldn\'t be deleted.'); },
    onSuccess: (_d, id) => { qc.setQueryData<Comment[]>(['comments', postId], l => l?.filter(x => x.id !== id)); patchPost(qc, postId, p => ({ ...p, comments_count: Math.max(0, p.comments_count - 1) })); },
    onError: (e: Error) => toast.error(e.message),
  });
}

/** Add each row's person, all in one request. */
export async function withAuthors<T extends Record<string, any>>(rows: T[] | null, key = 'user_id'): Promise<(T & { author: PostAuthor })[]> {
  if (!rows?.length) return [];
  const ids = [...new Set(rows.map(r => r[key]).filter(Boolean))];
  const { data } = ids.length ? await db.from<PostAuthor>('public_profiles').select('id,username,full_name,avatar_url,verified,verified_type,role').in('id', ids) : { data: [] as PostAuthor[] };
  const m = new Map((data || []).map(p => [p.id, p]));
  return rows.map(r => ({ ...r, author: m.get(r[key]) || { id: r[key], username: null, full_name: null, avatar_url: null, verified: false } }));
}

export function useTrending() {
  return useQuery<Post[]>({ queryKey: ['trending'], staleTime: 120_000, queryFn: async () => { const r = await api<FeedPage>('feed.php?tab=popular&limit=5'); return withMedia(r.posts); } });
}
