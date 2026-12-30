import React, { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';

/** A search box that waits until you pause before it searches. */
const SearchBox: React.FC<{ value: string; onChange: (v: string) => void; label: string; className?: string; wait?: number }> = ({ value, onChange, label, className, wait = 250 }) => {
  const [text, setText] = useState(value);
  useEffect(() => { setText(t => (t.trim() === value ? t : value)); }, [value]);
  useEffect(() => { if (text.trim() === value) return; const i = setTimeout(() => onChange(text.trim()), wait); return () => clearTimeout(i); }, [text]);   // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={cn('relative', className)}>
      <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-umurage-subtle" />
      <input value={text} onChange={e => setText(e.target.value)} placeholder={label} aria-label={label} type="text" inputMode="search" enterKeyHint="search" className="field !pl-11 !pr-11" />
      {text && <button type="button" onClick={() => { setText(''); onChange(''); }} aria-label="Clear" className="btn-icon absolute right-1 top-1/2 !h-9 !w-9 -translate-y-1/2"><X size={16} /></button>}
    </div>
  );
};
export default SearchBox;
