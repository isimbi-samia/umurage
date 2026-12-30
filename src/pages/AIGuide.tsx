import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Loader2, Plus, Send, Sparkles } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/common/Page';
import { cn } from '@/lib/utils';

interface Line { id: number; role: 'user' | 'assistant'; content: string; sources?: string[]; from?: string; failed?: boolean }
const ASK: Record<string, string[]> = {
  en: ['What is Umuganura?', 'Tell me about the Inyambo cattle', 'What does an Intore dancer wear?', 'How is Imigongo made?'], rw: ['Umuganura ni iki?', 'Mbwira ku nka z\'Inyambo', 'Intore zambara iki?', 'Imigongo ikorwa ite?'],
  fr: ['Qu\'est-ce que l\'Umuganura ?', 'Parlez-moi des vaches Inyambo', 'Que portent les danseurs Intore ?', 'Comment fait-on l\'Imigongo ?'], sw: ['Umuganura ni nini?', 'Niambie kuhusu ng\'ombe wa Inyambo', 'Wachezaji wa Intore huvaa nini?', 'Imigongo hutengenezwaje?'],
};
const AIGuide: React.FC = () => {
  const { user, aiOn } = useAuth(); const { t, lang } = useLanguage(); const KEY = `umurage-guide-${user!.id}`;
  const [lines, setLines] = useState<Line[]>(() => { try { return JSON.parse(sessionStorage.getItem(KEY) || '[]'); } catch { return []; } }); const [text, setText] = useState(''), [busy, setBusy] = useState(false); const end = useRef<HTMLDivElement>(null), stop = useRef<AbortController | null>(null);
  useEffect(() => { try { sessionStorage.setItem(KEY, JSON.stringify(lines.slice(-40))); } catch { /* not kept */ } }, [lines, KEY]);
  useEffect(() => { if (lines.length) end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [lines.length, busy]);
  useEffect(() => () => stop.current?.abort(), []);
  const ask = async (q: string) => {
    q = q.trim(); if (!q || busy) return; const before = lines.filter(l => !l.failed); const all = [...before, { id: Date.now(), role: 'user' as const, content: q }]; setLines(all); setText(''); setBusy(true); const c = (stop.current = new AbortController());
    let a: Line;
    try {
      const r = await api('ai/guide.php', { messages: all.slice(-8).map(l => ({ role: l.role, content: l.content })), language: lang }, c.signal);
      a = r.content ? { id: Date.now() + 1, role: 'assistant', content: r.content, sources: r.sources, from: r.from } : { id: Date.now() + 1, role: 'assistant', failed: true, content: r.from === 'off' ? 'I have no checked record about that yet. Try another subject, or ask the community in Discussions.' : 'I can\'t answer right now. Please try again in a moment.' };
    } catch (e) { if ((e as Error).name === 'AbortError') return; a = { id: Date.now() + 1, role: 'assistant', failed: true, content: (e as Error).message }; }
    setLines(l => [...l, a]); setBusy(false);
  };
  return (
    <div className="animate-fade-in mx-auto flex min-h-[calc(100dvh-11rem)] max-w-3xl flex-col lg:min-h-[calc(100dvh-8rem)]">
      <PageHeader icon={<Sparkles size={24} />} title={t('nav.ai')} text={aiOn ? 'Ask about Rwandan culture. Answers are written by AI and can be wrong; a source is named only when one was used.' : 'Ask about Rwandan culture. Answers come from the records that have been checked on Umurage Hub.'} actions={lines.length > 0 && <button className="btn-quiet" onClick={() => { stop.current?.abort(); setLines([]); setBusy(false); }}><Plus size={16} /> New chat</button>} />
      <div className="flex-1 space-y-4 pb-4" role="log" aria-live="polite">
        {!lines.length && <div className="umurage-card p-6 text-center sm:p-8"><p className="font-cinzel text-xl font-semibold">Muraho, {user!.name.split(' ')[0]}</p><p className="mt-1 text-sm text-umurage-muted">What would you like to know?</p><div className="mt-5 grid gap-2.5 sm:grid-cols-2">{(ASK[lang] || ASK.en).map(q => <button key={q} onClick={() => ask(q)} className="card-link min-h-[52px] rounded-2xl border border-umurage-border bg-umurage-surface px-4 py-3 text-left text-sm font-medium">{q}</button>)}</div></div>}
        {lines.map(l => <div key={l.id} className={cn('animate-fade-in flex', l.role === 'user' ? 'justify-end' : 'gap-2.5')}>{l.role === 'assistant' && <span className="mt-1 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-umurage-gold/15 text-umurage-gold"><Sparkles size={17} /></span>}
          <div className={cn('max-w-[85%] rounded-3xl px-4 py-3 text-[0.95rem] leading-relaxed', l.role === 'user' ? 'rounded-br-md bg-umurage-strong text-umurage-ongold' : 'umurage-card !rounded-3xl !rounded-tl-md')}><p className={cn('whitespace-pre-line break-words', l.failed && 'text-umurage-muted')}>{l.content}</p>{!!l.sources?.length && <p className="mt-2.5 flex items-start gap-1.5 border-t border-umurage-border pt-2 text-xs text-umurage-muted"><BookOpen size={13} className="mt-0.5 flex-shrink-0 text-umurage-gold" /> {l.sources.join(', ')}</p>}</div></div>)}
        {busy && <div className="flex items-center gap-2.5 text-sm text-umurage-muted"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-umurage-gold/15 text-umurage-gold"><Loader2 size={17} className="animate-spin" /></span> Thinking</div>}
        <div ref={end} className="scroll-mb-40" />
      </div>
      <form onSubmit={e => { e.preventDefault(); ask(text); }} className="sticky bottom-20 z-10 flex items-end gap-2 rounded-3xl border border-umurage-border bg-umurage-card p-2 shadow-lift lg:bottom-4"><textarea rows={1} value={text} maxLength={2000} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); ask(text); } }} placeholder={t('ai.placeholder')} aria-label={t('ai.placeholder')} className="max-h-36 min-h-[44px] flex-1 resize-none bg-transparent px-3 py-2.5 text-sm outline-none [field-sizing:content]" /><button className="btn-gold !h-11 !w-11 !rounded-full !p-0" disabled={busy || !text.trim()} aria-label="Ask"><Send size={18} /></button></form>
    </div>
  );
};
export default AIGuide;
