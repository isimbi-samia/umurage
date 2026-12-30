import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, HeartHandshake, Image as ImageIcon, Loader2, Lock, Mic, Plus, Trash2, Video } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { db } from '@/lib/db';
import { uploadFile } from '@/lib/uploadMedia';
import { timeAgo } from '@/lib/format';
import { Area, Field } from '@/components/common/Field';
import { Tabs } from '@/components/common/Glide';
import FilePick from '@/components/common/FilePick';
import { CardSkeleton, Confirm, EmptyState, ErrorState, Modal, PageHeader, Picture, ReadMore, Repeat } from '@/components/common/Page';

type Kind = 'personal_note' | 'image' | 'video' | 'audio';
interface Item { id: string; item_type: string; created_at: string; item_data: { title?: string; description?: string; media_url?: string | null } | null }
const KINDS: { key: Kind; label: string; icon: React.ElementType; accept?: string }[] = [{ key: 'personal_note', label: 'Note', icon: FileText }, { key: 'image', label: 'Photo', icon: ImageIcon, accept: 'image/*' }, { key: 'audio', label: 'Sound', icon: Mic, accept: 'audio/*' }, { key: 'video', label: 'Video', icon: Video, accept: 'video/*' }];

const Add: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const qc = useQueryClient(); const [kind, setKind] = useState<Kind>('personal_note'), [title, setTitle] = useState(''), [text, setText] = useState(''), [file, setFile] = useState<File | null>(null), [pct, setPct] = useState(0); const k = KINDS.find(x => x.key === kind)!;
  const save = useMutation({
    mutationFn: async () => { if (k.accept && !file) throw new Error('Choose a file first.'); const media_url = file ? await uploadFile(file, setPct) : null; const { error } = await db.from('heritage_saves').insert({ item_type: kind, item_id: crypto.randomUUID?.() ?? `item-${Date.now()}`, item_data: { title: title.trim(), description: text.trim(), media_url } }); if (error) throw new Error(error.message); },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['my-heritage'] }); toast.success('Saved.'); onClose(); },
  });
  return (
    <Modal onClose={onClose} title="Add to your collection" text="It isn't shown to anyone else on Umurage Hub." busy={save.isPending} footer={<><button className="btn-quiet" onClick={onClose} disabled={save.isPending}>Cancel</button><button className="btn-gold" form="keep" disabled={save.isPending || !title.trim()}>{save.isPending && <Loader2 size={16} className="animate-spin" />} {save.isPending && file && pct < 100 ? `Uploading ${pct}%` : 'Save'}</button></>}>
      <form id="keep" className="space-y-5" onSubmit={e => { e.preventDefault(); save.mutate(); }}>
        <Tabs label="Kind" value={kind} onChange={v => { setKind(v); setFile(null); }} className="w-full [&>button]:flex-1 [&>button]:!px-2" items={KINDS.map(x => ({ key: x.key, label: x.label, icon: <x.icon size={15} /> }))} />
        {k.accept && <FilePick file={file} accept={k.accept} label={`Choose a ${k.label.toLowerCase()} file`} onPick={f => { if (f && !f.type.startsWith(k.accept!.slice(0, -1))) toast.error(`That isn't a ${k.label.toLowerCase()} file.`); else setFile(f); }} />}
        <Field label="Title" value={title} onChange={setTitle} required maxLength={200} placeholder="My grandfather's songs" /><Area label="Notes" value={text} onChange={setText} rows={5} maxLength={5000} placeholder="Who, where, when, and what it means to you" />
        {save.error && <p role="alert" className="text-sm text-red-400">{(save.error as Error).message}</p>}
      </form>
    </Modal>
  );
};

const MyHeritage: React.FC = () => {
  const { t } = useLanguage(); const { user } = useAuth(); const qc = useQueryClient(); const [add, setAdd] = useState(false), [ask, setAsk] = useState<Item | null>(null);
  const { data = [], isLoading, error, refetch } = useQuery<Item[]>({ queryKey: ['my-heritage', user?.id], queryFn: async () => { const { data, error } = await db.from<Item>('heritage_saves').select().order('created_at', { ascending: false }).limit(300); if (error) throw new Error(error.message); return data || []; } });
  const del = useMutation({ mutationFn: async (id: string) => { const { error } = await db.from('heritage_saves').delete().eq('id', id); if (error) throw new Error(error.message); }, onSuccess: () => { qc.invalidateQueries({ queryKey: ['my-heritage'] }); setAsk(null); toast.success('Deleted.'); }, onError: (e: Error) => toast.error(e.message) });
  const button = <button className="btn-gold" onClick={() => setAdd(true)}><Plus size={17} /> Add</button>;
  return (
    <div className="animate-fade-in">
      <PageHeader icon={<HeartHandshake size={24} />} title={t('nav.heritage')} text={<span className="inline-flex items-center gap-1.5"><Lock size={14} /> Your family's memories. Not shown to other members.</span>} actions={button} />
      {isLoading ? <Repeat n={3} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><CardSkeleton /></Repeat> : error ? <ErrorState error={error} onRetry={refetch} /> : !data.length ? <EmptyState icon={<HeartHandshake size={24} />} title="Start your family's collection" text="Keep a photo, a voice or a note about where you come from." action={button} /> : (
        <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">{data.map(i => { const d = i.item_data || {}; const K = KINDS.find(k => k.key === i.item_type) || KINDS[0]; return (
          <article key={i.id} className="umurage-card animate-fade-in overflow-hidden">
            {d.media_url && (i.item_type === 'video' ? <video src={d.media_url} controls preload="metadata" className="max-h-64 w-full bg-black" /> : i.item_type === 'audio' ? <audio src={d.media_url} controls preload="none" className="w-full p-3 pb-0" /> : <Picture src={d.media_url} alt={d.title} className="h-48" />)}
            <div className="p-4"><div className="flex items-start gap-2"><h3 className="min-w-0 flex-1 break-words font-semibold leading-snug">{d.title || 'No title'}</h3><button className="btn-icon -mr-2 -mt-2 hover:!text-red-400" aria-label={`Delete ${d.title || 'this'}`} onClick={() => setAsk(i)}><Trash2 size={16} /></button></div>{d.description && <ReadMore text={d.description} />}<p className="mt-2 flex items-center gap-1.5 text-xs text-umurage-subtle"><K.icon size={13} /> {K.label} · {timeAgo(i.created_at)}</p></div>
          </article>); })}</div>)}
      {add && <Add onClose={() => setAdd(false)} />}{ask && <Confirm title="Delete this?" text="It can't be brought back." busy={del.isPending} onClose={() => setAsk(null)} onYes={() => del.mutate(ask.id)} />}
    </div>
  );
};
export default MyHeritage;
