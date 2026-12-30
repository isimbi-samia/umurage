import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { BookOpen, Clapperboard, FileText, Image as ImageIcon, Loader2, Mic, Music, PenLine, UploadCloud, Video } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useCreatePost } from '@/hooks/usePosts';
import { useAddStory } from '@/hooks/useStories';
import type { RwandanCulturalMusic } from '@/data/rwandaCulturalMusic';
import { formatSoundMetaTag, formatStoryCaptionWithSound } from '@/lib/soundMetadata';
import { formatFileSize, processMediaFile, shrinkPicture, uploadFile } from '@/lib/uploadMedia';
import { CATEGORIES, REGIONS } from '@/lib/lists';
import { Area, Choice, Field } from '@/components/common/Field';
import { Tabs } from '@/components/common/Glide';
import FilePick from '@/components/common/FilePick';
import { PageHeader } from '@/components/common/Page';
import SoundPicker from '@/components/features/SoundPicker';

const DOCS = '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.epub,.txt,.rtf';
const KINDS = [
  { key: 'image', label: 'Picture', icon: ImageIcon, accept: 'image/*', say: 'a picture' }, { key: 'video', label: 'Video', icon: Video, accept: 'video/*', say: 'a video' }, { key: 'audio', label: 'Audio', icon: Mic, accept: 'audio/*', say: 'a sound file' },
  { key: 'article', label: 'Writing', icon: PenLine, accept: '', say: '' }, { key: 'book', label: 'Book', icon: BookOpen, accept: DOCS, say: 'a book (PDF or EPUB)' }, { key: 'document', label: 'Document', icon: FileText, accept: DOCS, say: 'a document' }, { key: 'story', label: 'Story, 24 hours', icon: Clapperboard, accept: 'image/*,video/*', say: 'a picture or a short video' },
] as const;
type Kind = (typeof KINDS)[number]['key'];
const kindOf = (f: File): Kind | null => (f.type.startsWith('image/') ? 'image' : f.type.startsWith('video/') ? 'video' : f.type.startsWith('audio/') ? 'audio' : /\.(pdf|docx?|pptx?|xlsx?|epub|txt|rtf)$/i.test(f.name) ? 'document' : null);
const fits = (k: Kind, f: File) => { const is = kindOf(f); return k === is || (k === 'book' && is === 'document') || (k === 'story' && (is === 'image' || is === 'video')); };

const Upload: React.FC = () => {
  const { uploadMax } = useAuth(); const { t } = useLanguage(); const go = useNavigate(); const [params] = useSearchParams(); const post = useCreatePost(), story = useAddStory();
  const [kind, setKind] = useState<Kind>(() => (KINDS.find(k => k.key === params.get('type'))?.key ?? 'image')); const k = KINDS.find(x => x.key === kind)!;
  const [file, setFile] = useState<File | null>(null), [cover, setCover] = useState<File | null>(null), [duration, setDuration] = useState<string | null>(null), [song, setSong] = useState<RwandanCulturalMusic | null>(null), [mute, setMute] = useState(false), [songs, setSongs] = useState(false), [step, setStep] = useState(''), [error, setError] = useState('');
  const [f, setF] = useState({ title: '', description: '', category: 'History', region: 'Kigali City', tags: '' }); const set = (n: keyof typeof f) => (v: string) => setF(o => ({ ...o, [n]: v })); const busy = !!step;
  const dirty = !!(file || f.title || f.description);
  useEffect(() => { const p = params.get('type'); if (p && KINDS.some(x => x.key === p)) setKind(p as Kind); }, [params]);
  useEffect(() => { if (!dirty && !busy) return; const h = (e: BeforeUnloadEvent) => e.preventDefault(); window.addEventListener('beforeunload', h); return () => window.removeEventListener('beforeunload', h); }, [dirty, busy]);

  const change = (n: Kind) => { setKind(n); setError(''); if (file && !fits(n, file)) { setFile(null); setDuration(null); setCover(null); } };
  const pick = async (x: File | null) => {
    setError(''); setDuration(null); setFile(null); if (!x) { setCover(null); return; }
    let now = kind; if (!fits(kind, x)) { const is = kindOf(x); if (!is) { setError('That kind of file can\'t be shared here.'); return; } now = is; setKind(is); toast.info(`That's ${KINDS.find(y => y.key === is)!.say}, so it's set to ${KINDS.find(y => y.key === is)!.label}.`); }
    if (x.type.startsWith('image/')) x = await shrinkPicture(x);
    if (uploadMax && x.size > uploadMax) { setError(`That file is ${formatFileSize(x.size)}. This site takes files up to ${formatFileSize(uploadMax)}.`); return; }
    setFile(x);
    if (now === 'video' || now === 'audio') { const m = await processMediaFile(x, now); if (m.thumbnailUrl) URL.revokeObjectURL(m.thumbnailUrl); setDuration(m.duration); if (m.thumbnailBlob) setCover(c => c ?? new File([m.thumbnailBlob!], 'cover.jpg', { type: 'image/jpeg' })); }
  };
  const send = async (e: React.FormEvent) => {
    e.preventDefault(); setError(''); if (k.accept && !file) { setError(`Choose ${k.say} first.`); return; } if (kind === 'article' && !f.description.trim()) { setError('Write something first.'); return; }
    setStep('Starting');
    try {
      const url = file ? await uploadFile(file, p => setStep(`Uploading ${p}%`)) : undefined; setStep('Saving');
      if (kind === 'story') { await story.mutateAsync({ media_url: url!, type: file!.type.startsWith('video/') ? 'video' : 'image', caption: formatStoryCaptionWithSound(f.description, song, mute) || null }); go('/stories'); return; }
      const thumbnail_url = cover ? await uploadFile(cover) : undefined; const tags = [...new Set(f.tags.split(/[,#]/).map(x => x.trim()).filter(Boolean))].slice(0, 12); if (song) tags.push(formatSoundMetaTag(song, mute));
      const p = await post.mutateAsync({ type: kind, title: f.title.trim(), description: f.description.trim() || null, media_url: url, thumbnail_url, duration, category: f.category, region: f.region, tags }); toast.success('Shared. Murakoze!'); go(`/post/${p.id}`);
    } catch (x) { setError((x as Error).message); setStep(''); }
  };
  const isStory = kind === 'story';
  return (
    <div className="animate-fade-in mx-auto max-w-2xl">
      <PageHeader icon={<UploadCloud size={24} />} title={t('upload.title')} text="Share something about Rwanda's culture and history." />
      <Tabs label="What are you sharing" value={kind} onChange={change} className="mb-5" items={KINDS.map(x => ({ key: x.key, label: x.label, icon: <x.icon size={15} /> }))} />
      <form onSubmit={send} className="umurage-card space-y-5 p-5 sm:p-6">
        {k.accept && <FilePick file={file} onPick={pick} accept={k.accept} label={`Choose ${k.say}, or drop it here`} hint={uploadMax ? `Up to ${formatFileSize(uploadMax)}` : undefined} />}
        {!isStory && <Field label="Title" value={f.title} onChange={set('title')} required maxLength={200} />}
        <Area label={isStory ? 'Caption' : kind === 'article' ? 'Your text' : 'About it'} value={f.description} onChange={set('description')} rows={kind === 'article' ? 12 : 4} maxLength={isStory ? 300 : 50000} placeholder={isStory ? 'Say something about it' : kind === 'article' ? '' : 'What it shows, where it comes from, why it matters'} />
        {!isStory && <><div className="grid gap-5 sm:grid-cols-2"><Choice label="Subject" value={f.category} onChange={set('category')} options={CATEGORIES} /><Choice label="Region" value={f.region} onChange={set('region')} options={REGIONS} /></div>
          <Field label="Tags" value={f.tags} onChange={set('tags')} placeholder="intore, dance, huye" hint="Separate them with commas." />
          {kind !== 'image' && <div><span className="field-label">Cover picture{kind === 'video' ? ' (taken from the video, change it if you like)' : ' (optional)'}</span><FilePick file={cover} onPick={x => { if (x && !x.type.startsWith('image/')) toast.error('A cover has to be a picture.'); else setCover(x); }} accept="image/*" label="Choose a cover" /></div>}</>}
        {(isStory || kind === 'image' || kind === 'video') && <div className="flex flex-wrap items-center gap-3 rounded-xl bg-umurage-surface p-3"><Music size={18} className="text-umurage-gold" /><p className="min-w-0 flex-1 truncate text-sm">{song ? `${song.title}${song.artist ? `, ${song.artist}` : ''}` : 'Music'}</p><button type="button" className="btn-outline-gold" onClick={() => setSongs(true)}>{song ? 'Change' : 'Add music'}</button>{song && (kind === 'video' || file?.type.startsWith('video/')) && <label className="flex w-full cursor-pointer items-center gap-2 text-sm"><input type="checkbox" checked={mute} onChange={e => setMute(e.target.checked)} className="h-5 w-5 accent-umurage-strong" /> Turn off the video's own sound</label>}</div>}
        {error && <p role="alert" className="rounded-xl border border-red-500/40 bg-red-900/15 px-3.5 py-2.5 text-sm text-red-400">{error}</p>}
        <div className="flex justify-end gap-2"><Link to="/" className="btn-quiet">Cancel</Link><button className="btn-gold min-w-[140px]" disabled={busy || (!isStory && !f.title.trim())}>{busy ? <><Loader2 size={16} className="animate-spin" /> {step}</> : isStory ? 'Post story' : 'Share'}</button></div>
      </form>
      {songs && <SoundPicker chosen={song} onPick={setSong} onClose={() => setSongs(false)} />}
    </div>
  );
};
export default Upload;
