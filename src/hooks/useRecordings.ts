import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { db } from '@/lib/db';
import { PostAuthor, withAuthors } from './usePosts';

export interface Recording {
  id: string; user_id: string; title: string; description: string | null; audio_url: string | null; duration: string | null; storyteller_name: string | null; elder_name: string | null; elder_age: number | null; region: string | null;
  language: string; category: string | null; media_type: string; tags: string[] | null; transcript: string | null; ai_translation: string | null; visibility: 'public' | 'private'; verified: boolean; created_at: string; author?: PostAuthor;
}
export function useRecordings(userId?: string) {
  return useQuery<Recording[]>({
    queryKey: ['recordings', userId || 'all'], staleTime: 60_000,
    queryFn: async () => { let q = db.from<Recording>('heritage_recordings').select().order('created_at', { ascending: false }).limit(200); if (userId) q = q.eq('user_id', userId); const { data, error } = await q; if (error) throw new Error(error.message); return withAuthors(data); },
  });
}
export function useSaveRecording() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (r: Partial<Recording>) => { const { data, error } = await db.from<Recording>('heritage_recordings').insert(r).select().single(); if (error) throw new Error(error.message); return data; },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['recordings'] }),
  });
}
export function useDeleteRecording() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { const { data, error } = await db.from('heritage_recordings').delete().eq('id', id); if (error || !data?.length) throw new Error(error?.message || 'That recording couldn\'t be deleted.'); },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['recordings'] }); toast.success('Recording deleted.'); }, onError: (e: Error) => toast.error(e.message),
  });
}
