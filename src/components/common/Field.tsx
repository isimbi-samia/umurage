import React, { useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '@/lib/utils';

type P = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> & { label: string; hint?: React.ReactNode; error?: string; onChange: (v: string) => void; icon?: React.ReactNode };
/** A labelled box to type in, with its hint or problem under it. Passwords get a show button. */
export const Field: React.FC<P> = ({ label, hint, error, onChange, icon, type, className, ...rest }) => {
  const id = useId(); const [show, setShow] = useState(false); const pw = type === 'password';
  return (
    <div className={className}>
      <label htmlFor={id} className="field-label">{label}</label>
      <div className="relative">
        {icon && <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-umurage-subtle">{icon}</span>}
        <input id={id} type={pw && show ? 'text' : type} onChange={e => onChange(e.target.value)} aria-invalid={!!error} aria-describedby={error || hint ? `${id}-h` : undefined} className={cn('field', icon && 'pl-11', pw && 'pr-12', error && '!border-red-500')} {...rest} />
        {pw && <button type="button" onClick={() => setShow(s => !s)} aria-label={show ? 'Hide password' : 'Show password'} className="btn-icon absolute right-1 top-1/2 !h-9 !w-9 -translate-y-1/2">{show ? <EyeOff size={17} /> : <Eye size={17} />}</button>}
      </div>
      {(error || hint) && <p id={`${id}-h`} className={cn('mt-1.5 text-xs', error ? 'text-red-400' : 'text-umurage-subtle')}>{error || hint}</p>}
    </div>
  );
};
export const Area: React.FC<Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange'> & { label: string; hint?: React.ReactNode; onChange: (v: string) => void }> = ({ label, hint, onChange, className, ...rest }) => { const id = useId(); return <div className={className}><label htmlFor={id} className="field-label">{label}</label><textarea id={id} rows={4} onChange={e => onChange(e.target.value)} className="field resize-y" {...rest} />{hint && <p className="mt-1.5 text-xs text-umurage-subtle">{hint}</p>}</div>; };
export const Choice: React.FC<Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'onChange'> & { label: string; options: (string | { value: string; label: string })[]; onChange: (v: string) => void }> = ({ label, options, onChange, className, ...rest }) => { const id = useId(); return <div className={className}><label htmlFor={id} className="field-label">{label}</label><select id={id} onChange={e => onChange(e.target.value)} className="field cursor-pointer" {...rest}>{options.map(o => typeof o === 'string' ? <option key={o} value={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>)}</select></div>; };

/** How strong a password is, in words. The server has the final say. */
export const Strength: React.FC<{ value: string }> = ({ value }) => {
  if (!value) return null;
  const n = value.length < 8 ? 0 : 1 + Number(value.length >= 12) + Number(/[^a-z]/i.test(value) && /[a-z]/i.test(value));
  return <div className="mt-2 flex items-center gap-2 text-xs text-umurage-subtle"><span className="flex flex-1 gap-1">{[0, 1, 2].map(i => <span key={i} className={cn('h-1 flex-1 rounded-full transition-colors duration-300', i < n ? (n === 1 ? 'bg-red-500' : n === 2 ? 'bg-umurage-strong' : 'bg-green-500') : 'bg-umurage-border')} />)}</span>{['At least 8 characters', 'Easy to guess', 'Good', 'Strong'][n]}</div>;
};
