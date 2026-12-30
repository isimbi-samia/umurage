import React, { useState } from 'react';
import { Loader2, Mic, PenLine, UploadCloud } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useSaveRecording } from '@/hooks/useRecordings';
import { api } from '@/lib/api';
import { LANGS, RECORDING_KINDS, REGIONS } from '@/lib/lists';
import { getMediaDuration, uploadFile } from '@/lib/uploadMedia';
import { Modal, Toggle } from '@/components/common/Page';
import { Area, Choice, Field } from '@/components/common/Field';
import { Tabs } from '@/components/common/Glide';
import FilePick from '@/components/common/FilePick';
import AudioRecorder from './AudioRecorder';

const base64 = (f: File) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = no; r.readAsDataURL(f); });

/** Keep a story, song or proverb: record it, upload it, or write it down. */
const AddRecording: React.FC<{ onClose: () => void; start?: 'record' | 'upload' | 'write' }> = ({ onClose, start = 'record' }) => {
  const { aiOn } = useAuth(); const save = useSaveRecording(); const [how, setHow] = useState(start), [sound, setSound] = useState<{ file: File; seconds?: number } | null>(null), [ai, setAi] = useState(false), [agreed, setAgreed] = useState(false), [step, setStep] = useState(''), [error, setError] = useState('');
  const [f, setF] = useState({ title: '', elder_name: '', elder_age: '', description: '', region: 'Kigali City', category: 'Oral Story', language: 'Kinyarwanda', transcript: '', visibility: 'public' });
  const set = (k: keyof typeof f) => (v: string) => setF(o => ({ ...o, [k]: v })); const busy = !!step; const written = how === 'write';
  const send = async (e: React.FormEvent) => {
    e.preventDefault(); setError('');
    if (!written && !sound) { setError(how === 'record' ? 'Record something first.' : 'Choose a sound file first.'); return; }
    if (written && !f.transcript.trim()) { setError('Write the words first.'); return; }
    try {
      let audio_url: string | null = null, duration: string | null = null, extra: { transcript?: string | null; ai_translation?: string | null; tags?: string[] } = {};
      if (!written && sound) {
        duration = sound.seconds ? `${Math.floor(sound.seconds / 60)}:${String(sound.seconds % 60).padStart(2, '0')}` : await getMediaDuration(sound.file, 'audio');
        audio_url = await uploadFile(sound.file, p => setStep(`Uploading ${p}%`));
        if (ai) {
          setStep('Writing out the words');
          try { const r = await api('ai/transcribe.php', { title: f.title, description: f.description, category: f.category, language: f.language, audio_base64: await base64(sound.file), audio_mime: sound.file.type }); extra = { transcript: r.transcript, ai_translation: r.translation, tags: r.tags }; if (!r.transcript) toast.info('The words couldn\'t be written out this time. The recording is still saved.'); }
          catch (x) { toast.info(`${(x as Error).message} The recording is still saved.`); }
        }
      }
      setStep('Saving');
      await save.mutateAsync({ title: f.title.trim(), description: f.description.trim() || null, elder_name: f.elder_name.trim() || null, elder_age: f.elder_age ? Number(f.elder_age) : null, region: f.region, category: f.category, language: f.language, visibility: f.visibility as 'public' | 'private',
        media_type: written ? 'text' : 'audio', audio_url, duration, transcript: written ? f.transcript.trim() : extra.transcript ?? null, ai_translation: extra.ai_translation ?? null, tags: extra.tags ?? [] });
      toast.success(f.visibility === 'private' ? 'Saved. Only you can see it.' : 'Saved. Murakoze for keeping this story.'); onClose();
    } catch (x) { setError((x as Error).message); setStep(''); }
  };
  return (
    <Modal onClose={onClose} title="Keep a story" text="A tale, a song, a proverb or a memory." busy={busy} footer={<><button className="btn-quiet" onClick={onClose} disabled={busy}>Cancel</button><button form="recording" className="btn-gold" disabled={busy || !f.title.trim() || !agreed}>{busy ? <><Loader2 size={16} className="animate-spin" /> {step}</> : 'Save'}</button></>}>
      <form id="recording" onSubmit={send} className="space-y-5">
        <Tabs label="How" value={how} onChange={k => { setHow(k); setSound(null); setError(''); }} className="w-full [&>button]:flex-1" items={[{ key: 'record', label: 'Record', icon: <Mic size={15} /> }, { key: 'upload', label: 'Upload', icon: <UploadCloud size={15} /> }, { key: 'write', label: 'Write', icon: <PenLine size={15} /> }]} />
        {how === 'record' && <AudioRecorder onDone={setSound} />}
        {how === 'upload' && <FilePick file={sound?.file || null} onPick={x => { if (x && !x.type.startsWith('audio/')) setError('That isn\'t a sound file.'); else { setError(''); setSound(x ? { file: x } : null); } }} accept="audio/*" label="Choose a sound file" hint="MP3, M4A, WAV or OGG" />}
        {written && <Area label="The words" value={f.transcript} onChange={set('transcript')} rows={7} placeholder="Kera habayeho..." />}
        <Field label="Title" value={f.title} onChange={set('title')} required maxLength={200} placeholder="My grandmother's story of Umuganura" />
        <div className="grid grid-cols-[1fr_96px] gap-4"><Field label="Who told it" value={f.elder_name} onChange={set('elder_name')} maxLength={160} /><Field label="Their age" value={f.elder_age} onChange={set('elder_age')} type="number" min={1} max={125} /></div>
        <div className="grid gap-4 sm:grid-cols-3"><Choice label="Kind" value={f.category} onChange={set('category')} options={RECORDING_KINDS} /><Choice label="Language" value={f.language} onChange={set('language')} options={LANGS} /><Choice label="Region" value={f.region} onChange={set('region')} options={REGIONS} /></div>
        <Area label="About it" value={f.description} onChange={set('description')} rows={3} maxLength={3000} placeholder="Where it comes from, when it is told" />
        <Choice label="Who can see it" value={f.visibility} onChange={set('visibility')} options={[{ value: 'public', label: 'Everyone on Umurage Hub' }, { value: 'private', label: 'Only me' }]} />
        {aiOn && !written && <div className="flex items-center justify-between gap-4 rounded-xl bg-umurage-surface p-3.5"><p className="text-sm"><span className="block font-medium">Write out the words automatically</span><span className="text-xs text-umurage-subtle">The sound is sent to Google Gemini. Check the words afterwards.</span></p><Toggle label="Write out the words automatically" on={ai} onChange={setAi} /></div>}
        <label className="flex cursor-pointer items-start gap-3 text-sm"><input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} className="mt-0.5 h-5 w-5 flex-shrink-0 accent-umurage-strong" /> The person who told this agreed that I may keep and share it here.</label>
        {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
      </form>
    </Modal>
  );
};
export default AddRecording;
