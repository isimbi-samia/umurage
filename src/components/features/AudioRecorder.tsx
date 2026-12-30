import React, { useEffect, useRef, useState } from 'react';
import { Mic, Pause, Play, RotateCcw, Square } from 'lucide-react';
import { cn } from '@/lib/utils';

const mm = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const FORMATS = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm'];

/** Records from the microphone. The microphone is let go as soon as you stop or leave. */
const AudioRecorder: React.FC<{ onDone: (r: { file: File; seconds: number } | null) => void }> = ({ onDone }) => {
  const [state, setState] = useState<'idle' | 'on' | 'paused' | 'done'>('idle'), [secs, setSecs] = useState(0), [error, setError] = useState(''), [url, setUrl] = useState(''), [level, setLevel] = useState(0);
  const rec = useRef<MediaRecorder | null>(null), stream = useRef<MediaStream | null>(null), ctx = useRef<AudioContext | null>(null), time = useRef(0), gone = useRef(false);
  const release = () => { stream.current?.getTracks().forEach(t => t.stop()); stream.current = null; ctx.current?.close().catch(() => {}); ctx.current = null; };
  useEffect(() => { gone.current = false; return () => { gone.current = true; if (rec.current && rec.current.state !== 'inactive') rec.current.stop(); release(); }; }, []);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  useEffect(() => { if (state !== 'on') return; const i = setInterval(() => { time.current += 1; setSecs(time.current); }, 1000); return () => clearInterval(i); }, [state]);

  const start = async () => {
    setError(''); onDone(null); setUrl('');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { setError(window.isSecureContext ? 'This browser can\'t record sound. You can upload a file instead.' : 'Browsers only allow recording on a secure (https) address or on localhost. You can upload a file instead.'); return; }
    try { stream.current = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch (e) { setError((e as Error).name === 'NotFoundError' ? 'No microphone was found.' : 'Umurage Hub can\'t use your microphone. Allow it in your browser\'s settings for this site, then try again.'); return; }
    if (gone.current) { release(); return; }
    const type = FORMATS.find(f => MediaRecorder.isTypeSupported?.(f)); const chunks: Blob[] = []; const r = new MediaRecorder(stream.current, type ? { mimeType: type, audioBitsPerSecond: 64000 } : undefined); rec.current = r;
    r.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    r.onstop = () => {
      release(); if (gone.current) return;
      const mime = (r.mimeType || 'audio/webm').split(';')[0], ext = mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : 'webm'; const file = new File(chunks, `recording.${ext}`, { type: mime });
      if (!file.size) { setState('idle'); setError('Nothing was recorded. Please try again.'); return; }
      setUrl(URL.createObjectURL(file)); setState('done'); onDone({ file, seconds: time.current });
    };
    try {
      const c = new AudioContext(), a = c.createAnalyser(); a.fftSize = 256; c.createMediaStreamSource(stream.current).connect(a); ctx.current = c; const d = new Uint8Array(a.frequencyBinCount);
      const draw = () => { if (ctx.current !== c) return; a.getByteTimeDomainData(d); let m = 0; for (const x of d) m = Math.max(m, Math.abs(x - 128)); setLevel(Math.min(1, m / 60)); requestAnimationFrame(draw); }; draw();
    } catch { /* the level ring is only a nicety */ }
    time.current = 0; setSecs(0); r.start(1000); setState('on');
  };
  const flip = () => { const r = rec.current; if (!r) return; if (state === 'on') { r.pause(); setState('paused'); } else { r.resume(); setState('on'); } };
  return (
    <div className="rounded-2xl border border-umurage-border bg-umurage-surface px-4 py-6 text-center">
      {state === 'done' ? <><audio src={url} controls className="w-full" /><button type="button" className="btn-quiet mt-3" onClick={start}><RotateCcw size={16} /> Record again</button></> : <>
        <div className="relative mx-auto flex h-20 w-20 items-center justify-center"><span className="absolute inset-0 rounded-full bg-red-500/30 transition-transform duration-100" style={{ transform: `scale(${state === 'on' ? 1 + level * 0.6 : 1})`, opacity: state === 'on' ? 1 : 0 }} />
          <button type="button" onClick={state === 'idle' ? start : () => rec.current?.stop()} aria-label={state === 'idle' ? 'Start recording' : 'Stop recording'} className={cn('relative flex h-20 w-20 items-center justify-center rounded-full transition duration-200 active:scale-95', state === 'idle' ? 'bg-umurage-strong text-umurage-ongold' : 'bg-red-600 text-white')}>{state === 'idle' ? <Mic size={30} /> : <Square size={26} fill="currentColor" />}</button></div>
        <p className="mt-4 text-2xl font-semibold tabular-nums" role="timer">{mm(secs)}</p><p className="text-sm text-umurage-muted" aria-live="polite">{state === 'idle' ? 'Tap to start recording' : state === 'on' ? 'Recording. Tap the square when you\'re done.' : 'Paused'}</p>
        {state !== 'idle' && <button type="button" className="btn-outline-gold mt-3" onClick={flip}>{state === 'on' ? <><Pause size={16} /> Pause</> : <><Play size={16} /> Go on</>}</button>}</>}
      {error && <p role="alert" className="mt-3 text-sm text-red-400">{error}</p>}
    </div>
  );
};
export default AudioRecorder;
