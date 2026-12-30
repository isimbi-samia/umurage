import { useEffect } from 'react';
import { InfiniteData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api, withMedia, withoutBase } from '@/lib/api';
import { db } from '@/lib/db';
import { uploadFile } from '@/lib/uploadMedia';
import { useAuth } from '@/contexts/AuthContext';
import { useLiveRefresh } from './useNotifications';

export interface Message { id: string; conversation_id: string; sender_id: string; content: string; media_url: string | null; read: boolean; edited_at: string | null; created_at: string; state?: 'sending' | 'failed' }
export interface Person { id: string; username: string; full_name: string; avatar_url: string | null; verified: boolean; last_seen_at?: string | null }
export interface Conversation { id: string; updated_at: string; unread_count: number; other_user: Person; last_message: Message | null }
interface Page { messages: Message[]; more: boolean; read_to: string | null }
type Pages = InfiniteData<Page, string | null>;

export function useConversations() {
  const { user } = useAuth();
  return useQuery<Conversation[]>({ queryKey: ['conversations', user?.id], enabled: !!user, staleTime: 20_000, queryFn: async () => { const r = await api('messages.php'); return withMedia(r.conversations); } });
}

/** One open chat. Newer messages come in by themselves; older ones load a page at a time. */
export function useChat(chat: string | null) {
  const { user } = useAuth(); const qc = useQueryClient(); const key = ['chat', chat];
  useLiveRefresh(true);
  const q = useInfiniteQuery<Page, Error, Pages, unknown[], string | null>({
    queryKey: key, enabled: !!chat && !!user, initialPageParam: null, getNextPageParam: l => (l.more ? l.messages[0]?.created_at ?? undefined : undefined), staleTime: 5_000, refetchInterval: 5000,
    queryFn: async ({ pageParam }) => {
      const r = await api<Page>(`messages.php?chat=${chat}${pageParam ? `&before=${encodeURIComponent(pageParam)}` : ''}`); withMedia(r.messages);
      if (!pageParam) r.messages.push(...(qc.getQueryData<Pages>(key)?.pages[0]?.messages.filter(m => m.state) ?? []));   // keep what is still being sent
      return r;
    },
  });
  const messages = [...(q.data?.pages ?? [])].reverse().flatMap(p => p.messages);
  const readTo = q.data?.pages[0]?.read_to ?? null;
  const waiting = messages.some(m => m.sender_id !== user?.id && !m.read);
  useEffect(() => {
    if (!chat || !waiting || document.hidden) return;
    api('messages.php', { chat, read: true }).then(() => {
      qc.setQueryData<Pages>(key, d => d && { ...d, pages: d.pages.map(p => ({ ...p, messages: p.messages.map(m => (m.sender_id !== user?.id ? { ...m, read: true } : m)) })) });
      qc.setQueryData<Conversation[]>(['conversations', user?.id], l => l?.map(c => (c.id === chat ? { ...c, unread_count: 0 } : c)));
      qc.invalidateQueries({ queryKey: ['live'] });
    }).catch(() => {});
  }, [chat, waiting, user?.id]);   // eslint-disable-line react-hooks/exhaustive-deps

  const change = (f: (l: Message[]) => Message[]) => qc.setQueryData<Pages>(key, d => d && { ...d, pages: d.pages.map((p, i) => (i === 0 ? { ...p, messages: f(p.messages) } : { ...p, messages: f(p.messages).filter(m => p.messages.some(x => x.id === m.id)) })) });
  const send = useMutation({
    mutationFn: async ({ content, file }: { content: string; file?: File | null; id?: string }) => {
      const media_url = file ? await uploadFile(file) : null;
      const r = await api('messages.php', withoutBase({ chat, content, media_url })); return withMedia(r.message) as Message;
    },
    onMutate: ({ content, file, id: again }) => {
      const id = again || `new-${Date.now()}-${Math.random()}`;
      const m: Message = { id, conversation_id: chat!, sender_id: user!.id, content, media_url: file ? URL.createObjectURL(file) : null, read: false, edited_at: null, created_at: new Date().toISOString(), state: 'sending' };
      change(l => (l.some(x => x.id === id) ? l.map(x => (x.id === id ? m : x)) : [...l, m])); return { id };
    },
    onSuccess: (m, _v, c) => { change(l => l.filter(x => x.id !== m.id).map(x => (x.id === c.id ? m : x))); qc.invalidateQueries({ queryKey: ['conversations'] }); },
    onError: (e: Error, _v, c) => { change(l => l.map(x => (x.id === c?.id ? { ...x, state: 'failed' } : x))); toast.error(e.message); },
  });
  const edit = useMutation({
    mutationFn: async ({ id, content }: { id: string; content: string }) => { const { data, error } = await db.from<Message>('messages').update({ content }).eq('id', id); if (error || !data?.length) throw new Error(error?.message || 'That message couldn\'t be changed.'); return data[0]; },
    onSuccess: m => change(l => l.map(x => (x.id === m.id ? m : x))), onError: (e: Error) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => { if (id.startsWith('new-')) return; const { data, error } = await db.from('messages').delete().eq('id', id); if (error || !data?.length) throw new Error(error?.message || 'That message couldn\'t be deleted.'); },
    onSuccess: (_d, id) => { change(l => l.filter(x => x.id !== id)); qc.invalidateQueries({ queryKey: ['conversations'] }); }, onError: (e: Error) => toast.error(e.message),
  });
  return { ...q, messages, readTo, send, edit, remove };
}

/** Open the chat with someone (it is made the first time). */
export const startChat = async (personId: string): Promise<string> => (await api('messages.php', { start: personId })).id;
