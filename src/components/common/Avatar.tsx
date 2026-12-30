import React, { useState } from 'react';
import { BadgeCheck } from 'lucide-react';
import { cn } from '@/lib/utils';

const TONES = ['#8a5b0c', '#7a3b1d', '#4f5d2f', '#2f5d56', '#5b3a6b', '#8c3b3b', '#3a4f7a', '#6b5230'];
/** A picture with someone's initials, drawn here so no name is sent to another website. */
export function initialsAvatar(name?: string | null): string {
  const n = (name || 'U').trim() || 'U';
  const letters = n.split(/[\s_.@-]+/).filter(Boolean).slice(0, 2).map(w => Array.from(w)[0]).join('').toUpperCase().replace(/[<>&"']/g, '') || 'U';
  let h = 0; for (const c of n) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${TONES[h % TONES.length]}"/><text x="32" y="33" dy=".34em" text-anchor="middle" font-family="system-ui,sans-serif" font-size="25" font-weight="600" fill="#fff8ea">${letters}</text></svg>`)}`;
}

export const Avatar: React.FC<{ src?: string | null; name?: string | null; size?: number; className?: string; online?: boolean }> = ({ src, name, size = 40, className, online }) => {
  const [broken, setBroken] = useState<string | null>(null);
  return (
    <span className={cn('relative inline-block flex-shrink-0', className)} style={{ width: size, height: size }}>
      <img src={src && broken !== src ? src : initialsAvatar(name)} onError={() => src && setBroken(src)} alt="" width={size} height={size} loading="lazy" decoding="async"
        className="h-full w-full rounded-full border border-umurage-border object-cover" />
      {online && <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-umurage-card bg-green-500" title="Online now" />}
    </span>
  );
};

export const Verified: React.FC<{ type?: string | null; size?: number }> = ({ type, size = 15 }) => (
  <span title={type ? `Verified: ${type}` : 'Verified'} className="inline-flex flex-shrink-0 text-umurage-verified"><BadgeCheck size={size} aria-label="Verified" /></span>
);
