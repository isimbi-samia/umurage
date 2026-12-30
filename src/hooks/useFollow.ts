import { InfiniteData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { db } from '@/lib/db';
import { useAuth } from '@/contexts/AuthContext';
import type { Post, PostAuthor } from './usePosts';

/** Everyone I follow, as a set of ids. */
export function useFollowing() {
  const { user } = useAuth();
  return useQuery<Set<string>>({
    queryKey: ['following', user?.id], enabled: !!user, staleTime: 120_000,
    queryFn: async () => { const { data, error } = await db.from('follows').select('following_id').eq('follower_id', user!.id); if (error) throw new Error(error.message); return new Set((data || []).map((f: any) => f.following_id)); },
  });
}

/** Follow or unfollow. The button changes at once. */
export function useToggleFollow() {
  const qc = useQueryClient(); const { user } = useAuth();
  const paint = (id: string, on: boolean) => {
    qc.setQueryData<Set<string>>(['following', user?.id], s => { const n = new Set(s); if (on) n.add(id); else n.delete(id); return n; });
    qc.setQueryData<any>(['profile', id], (p: any) => (p ? { ...p, followers_count: Math.max(0, p.followers_count + (on ? 1 : -1)) } : p));
    qc.setQueriesData<InfiniteData<{ posts: Post[]; next: string | null }>>({ queryKey: ['posts'] }, d => d?.pages ? { ...d, pages: d.pages.map(pg => ({ ...pg, posts: pg.posts.map(p => (p.user_id === id ? { ...p, author: { ...p.author, followed_by_me: on } } : p)) })) } : d);
  };
  return useMutation({
    mutationFn: async ({ id, on }: { id: string; on: boolean }) => {
      const r = on ? await db.from('follows').insert({ following_id: id }) : await db.from('follows').delete().eq('follower_id', user!.id).eq('following_id', id);
      if (r.error) throw new Error(r.error.message);
    },
    onMutate: ({ id, on }) => paint(id, on),
    onError: (e: Error, { id, on }) => { paint(id, !on); toast.error(e.message); },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['people'] }); qc.invalidateQueries({ queryKey: ['profile', user?.id] }); },
  });
}

/** People to meet: verified first, then the most followed. */
export function useSuggestedPeople() {
  const { user } = useAuth();
  return useQuery<PostAuthor[]>({
    queryKey: ['suggested-people', user?.id], staleTime: 300_000,
    queryFn: async () => { const { data, error } = await db.from<PostAuthor>('public_profiles').select('id,username,full_name,avatar_url,verified,verified_type,followers_count,role').neq('id', user?.id ?? '').order('verified', { ascending: false }).order('followers_count', { ascending: false }).limit(5); if (error) throw new Error(error.message); return data || []; },
  });
}

export interface CulturalEvent { id: string; creator_id: string; title: string; description: string | null; event_date: string; start_date: string; end_date: string | null; location: string | null; event_type: string; category: string | null; image_url: string | null; rsvp_count: number; attendees_count: number; verified: boolean; created_at: string }
export function useUpcomingEvents(limit = 3) {
  return useQuery<CulturalEvent[]>({
    queryKey: ['events', 'upcoming', limit], staleTime: 120_000,
    queryFn: async () => { const { data, error } = await db.from<CulturalEvent>('cultural_events').select().gte('start_date', new Date(Date.now() - 6 * 3600e3).toISOString()).order('start_date').limit(limit); if (error) throw new Error(error.message); return data || []; },
  });
}
