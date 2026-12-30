/** Dates and numbers, written the same way everywhere. */
export function timeAgo(date?: string | null): string {
  if (!date) return '';
  const s = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (s < 60) return 'Just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d ago`;
  const d = new Date(date);
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) });
}
export function dayLabel(date: string): string {
  const d = new Date(date), t = new Date(), y = new Date(); y.setDate(t.getDate() - 1);
  if (d.toDateString() === t.toDateString()) return 'Today';
  if (d.toDateString() === y.toDateString()) return 'Yesterday';
  return d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
}
export const clock = (date: string) => new Date(date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
export function count(n?: number | null): string {
  const x = n || 0;
  if (x < 1000) return String(x);
  if (x < 1e6) return `${(x / 1000).toFixed(x < 10000 ? 1 : 0).replace(/\.0$/, '')}K`;
  return `${(x / 1e6).toFixed(1).replace(/\.0$/, '')}M`;
}
export const plural = (n: number, one: string, many = one + 's') => `${count(n)} ${n === 1 ? one : many}`;
export const money = (n: number, currency = 'RWF') => `${Math.round(n).toLocaleString('en-US')} ${currency}`;
/** The name to show for a person. */
export const nameOf = (p?: { full_name?: string | null; username?: string | null } | null) => p?.full_name || p?.username || 'Umurage member';
/** The address of a page of the app, to copy or share. */
export const pageUrl = (path: string) => new URL(path.replace(/^\//, ''), document.baseURI).href;
export async function share(path: string, title: string): Promise<'shared' | 'copied' | 'no'> {
  const url = pageUrl(path);
  if (navigator.share && window.matchMedia?.('(pointer: coarse)').matches) {
    try { await navigator.share({ title, url }); return 'shared'; } catch (e) { if ((e as Error).name === 'AbortError') return 'no'; }
  }
  try { await navigator.clipboard.writeText(url); return 'copied'; } catch { /* no clipboard on plain http: use the old way */ }
  const t = document.createElement('textarea'); t.value = url; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.append(t); t.select();
  const ok = document.execCommand('copy'); t.remove();
  return ok ? 'copied' : 'no';
}
