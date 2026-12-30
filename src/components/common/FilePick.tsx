import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FileText, UploadCloud, X } from 'lucide-react';
import { formatFileSize } from '@/lib/uploadMedia';
import { cn } from '@/lib/utils';

/** Choose a file by tapping, or drop one here. Shows what was chosen. */
const FilePick: React.FC<{ file: File | null; onPick: (f: File | null) => void; accept: string; label: string; hint?: string; preview?: 'auto' | 'none'; className?: string }> = ({ file, onPick, accept, label, hint, preview = 'auto', className }) => {
  const input = useRef<HTMLInputElement>(null); const [over, setOver] = useState(false); const url = useMemo(() => (file ? URL.createObjectURL(file) : ''), [file]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  const kind = file?.type.split('/')[0];
  return (
    <div className={className}>
      <input ref={input} type="file" accept={accept} hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onPick(f); }} />
      {file ? (
        <div className="overflow-hidden rounded-2xl border border-umurage-border bg-umurage-surface">
          {preview === 'auto' && kind === 'image' && <img src={url} alt="" className="max-h-80 w-full object-contain" />}
          {preview === 'auto' && kind === 'video' && <video src={url} controls playsInline className="max-h-80 w-full bg-black" />}
          {preview === 'auto' && kind === 'audio' && <audio src={url} controls className="w-full p-3" />}
          <div className="flex items-center gap-3 p-3"><FileText size={18} className="flex-shrink-0 text-umurage-gold" /><p className="min-w-0 flex-1 text-sm"><span className="block truncate font-medium">{file.name}</span><span className="text-xs text-umurage-subtle">{formatFileSize(file.size)}</span></p><button type="button" className="btn-quiet" onClick={() => input.current?.click()}>Change</button><button type="button" className="btn-icon" aria-label="Remove the file" onClick={() => onPick(null)}><X size={17} /></button></div>
        </div>
      ) : (
        <button type="button" onClick={() => input.current?.click()} onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files?.[0]; if (f) onPick(f); }}
          className={cn('flex w-full flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed px-4 py-9 text-center transition-colors duration-200', over ? 'border-umurage-gold bg-umurage-gold/10' : 'border-umurage-border bg-umurage-surface hover:border-umurage-gold/50')}>
          <UploadCloud size={28} className="text-umurage-gold" /><span className="text-sm font-semibold">{label}</span>{hint && <span className="text-xs text-umurage-subtle">{hint}</span>}
        </button>
      )}
    </div>
  );
};
export default FilePick;
