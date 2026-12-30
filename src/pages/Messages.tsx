import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Check, CheckCheck, Clock, Copy, ImagePlus, Loader2, MessageCircle, Pencil, Search, Send, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { Message, Person, startChat, useChat, useConversations } from '@/hooks/useMessages';
import { db } from '@/lib/db';
import { Avatar, Verified } from '@/components/common/Avatar';
import { GlideBox } from '@/components/common/Glide';
import { Confirm, Modal, Repeat, RowSkeleton } from '@/components/common/Page';
import { clock, dayLabel, nameOf, timeAgo } from '@/lib/format';
import { cn } from '@/lib/utils';

const isOnline = (p?: Person | null) => !!p?.last_seen_at && Date.now() - new Date(p.last_seen_at).getTime() < 3 * 60_000;

const ChatList: React.FC<{ open: string | null; onOpen: (id: string) => void }> = ({ open, onOpen }) => {
  const { user } = useAuth(); const { t } = useLanguage(); const { data = [], isLoading, error, refetch } = useConversations(); const [text, setText] = useState(''), [find, setFind] = useState(''), [busy, setBusy] = useState('');
  useEffect(() => { const i = setTimeout(() => setFind(text.trim()), 200); return () => clearTimeout(i); }, [text]);
  const people = useQuery<Person[]>({ queryKey: ['find-people', find], enabled: find.length > 0, queryFn: async () => { const x = `%${find.replace(/^@/, '').replace(/[%_\\]/g, '\\$&')}%`; const { data, error } = await db.from<Person>('public_profiles').select('id,username,full_name,avatar_url,verified').neq('id', user!.id).or([['full_name', 'ilike', x], ['username', 'ilike', x]]).limit(15); if (error) throw new Error(error.message); return data || []; } });
  const start = async (id: string) => { setBusy(id); try { onOpen(await startChat(id)); setText(''); } catch (e) { toast.error((e as Error).message); } setBusy(''); };
  return (
    <div className="flex h-full flex-col">
      <div className="px-4 pb-3 pt-4"><h1 className="mb-3 font-cinzel text-xl font-bold text-umurage-gold">{t('nav.messages')}</h1><div className="relative"><Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-umurage-subtle" /><input className="field !pl-10 !pr-10" value={text} onChange={e => setText(e.target.value)} placeholder="Find someone to message" aria-label="Find someone to message" />{text && <button className="btn-icon absolute right-1 top-1/2 !h-9 !w-9 -translate-y-1/2" aria-label="Clear" onClick={() => setText('')}><X size={15} /></button>}</div></div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {text.trim() ? people.isLoading || find !== text.trim() ? <Repeat n={4}><RowSkeleton /></Repeat> : !people.data?.length ? <p className="px-4 py-10 text-center text-sm text-umurage-muted">Nobody matches "{text}".</p>
          : people.data.map(p => <button key={p.id} onClick={() => start(p.id)} disabled={!!busy} className="flex w-full items-center gap-3 rounded-2xl p-2.5 text-left transition-colors hover:bg-umurage-raised"><Avatar src={p.avatar_url} name={nameOf(p)} size={46} /><span className="min-w-0 flex-1"><span className="flex items-center gap-1"><span className="truncate text-sm font-semibold">{nameOf(p)}</span>{p.verified && <Verified size={14} />}</span><span className="block truncate text-xs text-umurage-subtle">@{p.username}</span></span>{busy === p.id && <Loader2 size={17} className="animate-spin text-umurage-gold" />}</button>)
          : isLoading ? <Repeat n={6}><RowSkeleton /></Repeat> : error ? <button onClick={() => refetch()} className="w-full px-4 py-10 text-center text-sm text-umurage-muted">{(error as Error).message} <span className="text-umurage-gold">Try again</span></button>
            : !data.length ? <p className="px-6 py-12 text-center text-sm text-umurage-muted">No chats yet. Find someone above and say muraho.</p>
              : <GlideBox highlight="rounded-2xl bg-umurage-gold/15">{data.map(c => { const p = c.other_user, m = c.last_message, on = c.id === open; return (
                <button key={c.id} data-on={on} aria-current={on} onClick={() => onOpen(c.id)} className={cn('flex w-full items-center gap-3 rounded-2xl p-2.5 text-left transition-colors', !on && 'hover:bg-umurage-raised/70')}><Avatar src={p.avatar_url} name={nameOf(p)} size={50} online={isOnline(p)} />
                  <span className="min-w-0 flex-1"><span className="flex items-center gap-1"><span className="truncate text-sm font-semibold">{nameOf(p)}</span>{p.verified && <Verified size={14} />}<span className="ml-auto flex-shrink-0 pl-2 text-2xs text-umurage-subtle">{timeAgo(m?.created_at || c.updated_at)}</span></span>
                    <span className="flex items-center gap-2"><span className={cn('min-w-0 flex-1 truncate text-[0.85rem]', c.unread_count ? 'font-semibold' : 'text-umurage-muted')}>{m ? `${m.sender_id === user?.id ? 'You: ' : ''}${m.content || 'Photo'}` : 'Say muraho'}</span>{c.unread_count > 0 && <span className="min-w-[20px] rounded-full bg-umurage-strong px-1.5 text-center text-2xs font-bold leading-5 text-umurage-ongold">{c.unread_count}</span>}</span></span></button>); })}</GlideBox>}
      </div>
    </div>
  );
};

const Chat: React.FC<{ id: string; person?: Person; onBack: () => void }> = ({ id, person, onBack }) => {
  const { user } = useAuth(); const c = useChat(id); const [text, setText] = useState(''), [file, setFile] = useState<{ f: File; url: string } | null>(null), [edit, setEdit] = useState<Message | null>(null), [ask, setAsk] = useState<Message | null>(null), [menu, setMenu] = useState<string | null>(null), [photo, setPhoto] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null), input = useRef<HTMLTextAreaElement>(null), pick = useRef<HTMLInputElement>(null), low = useRef(true), tall = useRef(0); const first = c.messages[0]?.id, last = c.messages[c.messages.length - 1];
  // Stay at the newest message, unless you scrolled up to read; loading older ones doesn't move what you're reading.
  useLayoutEffect(() => { const b = box.current; if (b && tall.current) { b.scrollTop += b.scrollHeight - tall.current; tall.current = 0; } }, [first]);
  useLayoutEffect(() => { const b = box.current; if (b && (low.current || last?.sender_id === user?.id)) b.scrollTop = b.scrollHeight; }, [last?.id, c.isLoading, user?.id]);
  useEffect(() => { if (window.matchMedia('(pointer: fine)').matches) input.current?.focus(); }, []);
  useLayoutEffect(() => { const i = input.current; if (i) { i.style.height = 'auto'; i.style.height = `${Math.min(i.scrollHeight, 140)}px`; } }, [text]);
  const older = () => { const b = box.current; if (!b) return; low.current = b.scrollHeight - b.scrollTop - b.clientHeight < 80; if (b.scrollTop < 120 && c.hasNextPage && !c.isFetchingNextPage) { tall.current = b.scrollHeight; c.fetchNextPage(); } };
  const go = (e?: React.FormEvent) => { e?.preventDefault(); const v = text.trim(); if (edit) { if (v && v !== edit.content) c.edit.mutate({ id: edit.id, content: v }); setEdit(null); setText(''); return; } if (!v && !file) return; c.send.mutate({ content: v, file: file?.f }); setText(''); setFile(null); low.current = true; };
  return (
    <div className="flex h-full min-w-0 flex-col">
      <header className="flex items-center gap-3 border-b border-umurage-border px-3 py-2.5"><button onClick={onBack} className="btn-icon md:hidden" aria-label="Back to your chats"><ArrowLeft size={20} /></button>
        <Link to={person ? `/profile?user=${person.id}` : '#'} className="flex min-w-0 items-center gap-3"><Avatar src={person?.avatar_url} name={nameOf(person)} size={42} online={isOnline(person)} /><span className="min-w-0"><span className="flex items-center gap-1.5"><span className="truncate font-semibold">{nameOf(person)}</span>{person?.verified && <Verified />}</span><span className="block truncate text-xs text-umurage-subtle">{isOnline(person) ? 'Online now' : person?.last_seen_at ? `Last here ${timeAgo(person.last_seen_at).toLowerCase()}` : person && `@${person.username}`}</span></span></Link></header>
      <div ref={box} onScroll={older} role="log" aria-label="Messages" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4" onClick={() => setMenu(null)}>
        {c.isLoading ? <div className="flex h-full items-center justify-center"><Loader2 className="animate-spin text-umurage-gold" /></div> : c.error && !c.messages.length ? <div className="flex h-full flex-col items-center justify-center gap-3 text-sm text-umurage-muted">{c.error.message}<button className="btn-outline-gold" onClick={() => c.refetch()}>Try again</button></div>
          : !c.messages.length ? <div className="flex h-full flex-col items-center justify-center text-center text-sm text-umurage-muted"><Avatar src={person?.avatar_url} name={nameOf(person)} size={72} /><p className="mt-3">This is the start of your chat with {nameOf(person)}.</p></div> : <>
            {c.isFetchingNextPage && <Loader2 size={18} className="mx-auto mb-3 animate-spin text-umurage-gold" />}
            {c.messages.map((m, i) => { const prev = c.messages[i - 1], next = c.messages[i + 1], mine = m.sender_id === user?.id, day = !prev || dayLabel(prev.created_at) !== dayLabel(m.created_at);
              const run = !!prev && !day && prev.sender_id === m.sender_id && +new Date(m.created_at) - +new Date(prev.created_at) < 300_000, end = !next || next.sender_id !== m.sender_id || +new Date(next.created_at) - +new Date(m.created_at) >= 300_000; const read = mine && (m.read || (!!c.readTo && m.created_at <= c.readTo));
              return (
                <React.Fragment key={m.id}>{day && <p className="my-4 text-center text-xs font-medium text-umurage-subtle">{dayLabel(m.created_at)}</p>}
                  <div className={cn('group flex items-end gap-1', mine ? 'justify-end' : 'justify-start', run ? 'mt-0.5' : 'mt-3')}>
                    <div className={cn('relative max-w-[82%] sm:max-w-[70%]', mine && 'flex flex-col items-end')}>
                      <div onClick={e => { e.stopPropagation(); if (!m.state) setMenu(o => (o === m.id ? null : m.id)); }} className={cn('w-fit max-w-full cursor-pointer overflow-hidden rounded-[20px] text-sm leading-relaxed', mine ? 'bg-umurage-strong text-umurage-ongold' : 'bg-umurage-raised', mine ? run && 'rounded-tr-md' : run && 'rounded-tl-md', mine ? !end && 'rounded-br-md' : !end && 'rounded-bl-md', m.state && 'opacity-70')}>
                        {m.media_url && <button onClick={e => { e.stopPropagation(); setPhoto(m.media_url); }} className="block"><img src={m.media_url} alt="Photo" loading="lazy" onLoad={() => { const b = box.current; if (b && low.current) b.scrollTop = b.scrollHeight; }} className="max-h-72 min-h-[80px] max-w-full object-cover" /></button>}{m.content && <p className="whitespace-pre-line break-words px-3.5 py-2">{m.content}</p>}</div>
                      {menu === m.id && <div className="animate-fade-in mt-1 flex w-fit rounded-xl border border-umurage-border bg-umurage-card p-0.5 shadow-lift" onClick={e => e.stopPropagation()}>{m.content && <button className="btn-quiet !min-h-[36px] text-xs" onClick={() => { navigator.clipboard?.writeText(m.content).then(() => toast.success('Copied.')); setMenu(null); }}><Copy size={14} /> Copy</button>}{mine && m.content && <button className="btn-quiet !min-h-[36px] text-xs" onClick={() => { setEdit(m); setText(m.content); setMenu(null); input.current?.focus(); }}><Pencil size={14} /> Edit</button>}{mine && <button className="btn-quiet !min-h-[36px] text-xs !text-red-400" onClick={() => { setAsk(m); setMenu(null); }}><Trash2 size={14} /> Delete</button>}</div>}
                      {(end || m.state === 'failed') && <p className="mt-0.5 flex items-center gap-1 px-1.5 text-2xs text-umurage-subtle">{m.state === 'failed' ? <span className="text-red-400">Not sent. <button className="font-semibold underline" onClick={() => c.send.mutate({ content: m.content, id: m.id })} hidden={!m.content}>Send again</button></span> : <>{clock(m.created_at)}{m.edited_at && ' · edited'}{mine && (m.state === 'sending' ? <Clock size={12} /> : read ? <CheckCheck size={14} className="text-umurage-gold" aria-label="Read" /> : <Check size={14} aria-label="Sent" />)}</>}</p>}
                    </div></div></React.Fragment>); })}</>}
      </div>
      <form onSubmit={go} className="safe-b border-t border-umurage-border p-3">
        {edit && <p className="mb-2 flex items-center justify-between rounded-xl bg-umurage-raised px-3 py-1.5 text-xs">Editing your message <button type="button" onClick={() => { setEdit(null); setText(''); }} aria-label="Stop editing" className="p-1"><X size={14} /></button></p>}
        {file && <div className="relative mb-2 w-fit"><img src={file.url} alt="" className="h-20 rounded-xl" /><button type="button" onClick={() => setFile(null)} aria-label="Remove the photo" className="absolute -right-2 -top-2 rounded-full bg-black/80 p-1 text-white"><X size={13} /></button></div>}
        <div className="flex items-end gap-2">{!edit && <><button type="button" className="btn-icon" onClick={() => pick.current?.click()} aria-label="Add a photo"><ImagePlus size={20} /></button><input ref={pick} type="file" accept="image/*" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setFile({ f, url: URL.createObjectURL(f) }); }} /></>}
          <textarea ref={input} rows={1} value={text} maxLength={4000} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia('(pointer: fine)').matches) { e.preventDefault(); go(); } if (e.key === 'Escape' && edit) { setEdit(null); setText(''); } }} placeholder="Write a message" aria-label="Write a message" className="field max-h-36 !min-h-[44px] flex-1 resize-none !rounded-3xl" />
          <button className="btn-gold !h-11 !w-11 !rounded-full !p-0" disabled={!text.trim() && !file} aria-label={edit ? 'Save' : 'Send'}>{edit ? <Check size={19} /> : <Send size={18} />}</button></div>
      </form>
      {ask && <Confirm title="Delete this message?" text="It goes for both of you." busy={c.remove.isPending} onClose={() => setAsk(null)} onYes={() => c.remove.mutate(ask.id, { onSettled: () => setAsk(null) })} />}
      {photo && <Modal wide onClose={() => setPhoto(null)}><img src={photo} alt="Photo" className="mx-auto max-h-[75vh] rounded-xl" /></Modal>}
    </div>
  );
};

const Messages: React.FC = () => {
  const [q, setQ] = useSearchParams(); const open = q.get('chat'); const { data = [] } = useConversations(); const chat = data.find(c => c.id === open);
  return (
    <div className="flex h-[calc(100dvh-4rem)] overflow-hidden lg:h-[calc(100dvh-6.5rem)] lg:rounded-3xl lg:border lg:border-umurage-border lg:bg-umurage-card lg:shadow-lift">
      <aside className={cn('w-full border-umurage-border md:w-80 md:flex-shrink-0 md:border-r lg:w-[340px]', open ? 'hidden md:block' : 'pb-16 lg:pb-0')}><ChatList open={open} onOpen={id => setQ({ chat: id })} /></aside>
      <section className={cn('min-w-0 flex-1', !open && 'hidden md:block')}>{open ? <Chat key={open} id={open} person={chat?.other_user} onBack={() => setQ({})} /> : <div className="flex h-full flex-col items-center justify-center px-6 text-center text-sm text-umurage-muted"><span className="mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-umurage-gold/10 text-umurage-gold"><MessageCircle size={28} /></span>Choose a chat, or find someone to talk to.</div>}</section>
    </div>
  );
};
export default Messages;
