import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { db } from '@/lib/db';
import { useAuth } from '@/contexts/AuthContext';
import { withAuthors, PostAuthor } from './usePosts';

export interface Notification { id: string; user_id: string; type: string; actor_id: string | null; post_id: string | null; topic_id: string | null; reference_id: string | null; message: string; read: boolean; created_at: string; author?: PostAuthor }
interface Live { notifications: number; notifications_at: string | null; messages: number; messages_at: string | null; posts_at: string | null }

/**
 * What is new, asked for every few seconds while the page is open (and not at all while it is hidden).
 * Only the lists that changed are loaded again.
 */
export function useLive(fast = false) {
  const { user } = useAuth(); const qc = useQueryClient();
  const q = useQuery<Live>({ queryKey: ['live', user?.id], enabled: !!user, queryFn: () => api('live.php'), refetchInterval: fast ? 4000 : 15000, refetchIntervalInBackground: false, refetchOnWindowFocus: true, staleTime: 0, retry: false });
  return { ...q, qc };
}
/** Mounted once in the app: refreshes lists when something new arrives. */
export function useLiveRefresh(fast: boolean) {
  const { data, qc } = useLive(fast);
  useEffect(() => { if (data?.notifications_at) qc.invalidateQueries({ queryKey: ['notifications'] }); }, [data?.notifications_at, qc]);
  useEffect(() => { if (data) { qc.invalidateQueries({ queryKey: ['conversations'] }); qc.invalidateQueries({ queryKey: ['chat'] }); } }, [data?.messages_at, data?.messages, qc]);   // eslint-disable-line react-hooks/exhaustive-deps
}
export const useUnreadCount = () => useLive().data?.notifications ?? 0;
export const useUnreadMessages = () => useLive().data?.messages ?? 0;

/** The page a notification is about. */
export const notificationLink = (n: Notification): string | null =>
  n.post_id ? `/post/${n.post_id}` : n.topic_id ? `/discussions?topic=${n.topic_id}` : n.type === 'follow' && n.actor_id ? `/profile?user=${n.actor_id}`
    : n.type === 'event' ? `/cultural-events${n.reference_id ? `?id=${n.reference_id}` : ''}` : n.type === 'order' ? '/marketplace?view=orders' : n.type === 'verification' ? '/verification' : n.type === 'place' ? '/cultural-map' : null;

export function useNotifications(limit = 40) {
  const { user } = useAuth();
  return useQuery<Notification[]>({
    queryKey: ['notifications', user?.id, limit], enabled: !!user, staleTime: 30_000,
    queryFn: async () => { const { data, error } = await db.from<Notification>('notifications').select().order('created_at', { ascending: false }).limit(limit); if (error) throw new Error(error.message); return withAuthors(data, 'actor_id'); },
  });
}
function useChange<V>(run: (v: V) => PromiseLike<{ error: { message: string } | null }>, patch: (l: Notification[], v: V) => Notification[]) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: V) => { const { error } = await run(v); if (error) throw new Error(error.message); },
    onMutate: v => { qc.setQueriesData<Notification[]>({ queryKey: ['notifications'] }, l => (l ? patch(l, v) : l)); },
    onSettled: () => qc.invalidateQueries({ queryKey: ['live'] }),
    onError: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
}
export const useMarkAllRead = () => useChange<void>(() => db.from('notifications').update({ read: true }).eq('read', false), l => l.map(n => ({ ...n, read: true })));
export const useMarkOneRead = () => useChange<string>(id => db.from('notifications').update({ read: true }).eq('id', id), (l, id) => l.map(n => (n.id === id ? { ...n, read: true } : n)));
export const useDeleteNotification = () => useChange<string>(id => db.from('notifications').delete().eq('id', id), (l, id) => l.filter(n => n.id !== id));
