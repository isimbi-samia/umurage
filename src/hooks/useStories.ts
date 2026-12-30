import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { db } from '@/lib/db';
import { withAuthors, PostAuthor } from './usePosts';
import { useAuth } from '@/contexts/AuthContext';

export interface Story { id: string; user_id: string; media_url: string; type: string; caption: string | null; views: number; created_at: string; expires_at: string; author: PostAuthor }
export interface UserStoriesGroup { user_id: string; author: PostAuthor; stories: Story[]; seen: boolean }

const SEEN = 'umurage-stories-seen';
const seenIds = (): string[] => { try { return JSON.parse(localStorage.getItem(SEEN) || '[]'); } catch { return []; } };
export const markSeen = (id: string) => { const s = seenIds(); if (!s.includes(id)) try { localStorage.setItem(SEEN, JSON.stringify([...s, id].slice(-300))); } catch { /* not kept */ } };

export function useStories() {
  return useQuery<Story[]>({
    queryKey: ['stories'], staleTime: 60_000, refetchInterval: 120_000,
    queryFn: async () => { const { data, error } = await db.from<Story>('stories').select().gt('expires_at', new Date().toISOString()).order('created_at'); if (error) throw new Error(error.message); return withAuthors(data); },
  });
}
/** One circle per person: mine first, then the ones I haven't seen. */
export function useStoriesGroupedByUser() {
  const q = useStories(); const { user } = useAuth();
  const data = useMemo(() => {
    const m = new Map<string, UserStoriesGroup>(), seen = new Set(seenIds());
    for (const s of q.data ?? []) { if (!m.has(s.user_id)) m.set(s.user_id, { user_id: s.user_id, author: s.author, stories: [], seen: true }); const g = m.get(s.user_id)!; g.stories.push(s); if (!seen.has(s.id)) g.seen = false; }
    const last = (g: UserStoriesGroup) => g.stories[g.stories.length - 1].created_at;
    return [...m.values()].sort((a, b) => Number(b.user_id === user?.id) - Number(a.user_id === user?.id) || Number(a.seen) - Number(b.seen) || last(b).localeCompare(last(a)));
  }, [q.data, user?.id]);
  return { ...q, data };
}
export function useAddStory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (s: { media_url: string; type: string; caption?: string | null }) => { const { error } = await db.from('stories').insert(s); if (error) throw new Error(error.message); },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['stories'] }); toast.success('Your story is up for 24 hours.'); },
    onError: (e: Error) => toast.error(e.message),
  });
}
export function useDeleteStory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { const { data, error } = await db.from('stories').delete().eq('id', id); if (error || !data?.length) throw new Error(error?.message || 'That story couldn\'t be deleted.'); },
    onSuccess: (_d, id) => { qc.setQueryData<Story[]>(['stories'], l => l?.filter(s => s.id !== id)); toast.success('Story deleted.'); },
    onError: (e: Error) => toast.error(e.message),
  });
}
