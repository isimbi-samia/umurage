import type { RwandanCulturalMusic } from '@/data/rwandaCulturalMusic';
import { BASE, mediaUrl } from './api';

/** Music attached to a post (kept in its tags) or a story (kept in its caption). */
export interface SoundMeta { id?: string; title: string; artist: string; url: string; muteOriginalAudio?: boolean }

const pack = (s: RwandanCulturalMusic, mute: boolean) => {
  const u = s.audio_url || '';
  return `__sound:${JSON.stringify({ id: s.id, title: s.title, artist: s.artist || '', url: u.startsWith(BASE + 'uploads/') ? u.slice(BASE.length) : u, muteOriginalAudio: mute })}`;
};
const unpack = (json: string): SoundMeta | null => {
  try {
    const s = JSON.parse(json);
    if (typeof s?.url !== 'string' || !/^(https?:\/\/|uploads\/)/.test(s.url)) return null;
    return { ...s, title: String(s.title || 'Music'), artist: String(s.artist || ''), url: mediaUrl(s.url) };
  } catch { return null; }
};

export const formatSoundMetaTag = (s: RwandanCulturalMusic, mute = false) => pack(s, mute);
export const formatStoryCaptionWithSound = (caption: string | null | undefined, s: RwandanCulturalMusic | null, mute = false) => [caption?.trim(), s && pack(s, mute)].filter(Boolean).join(' ');

export function extractSoundFromTags(tags?: string[] | null): { sound: SoundMeta | null; cleanTags: string[] } {
  let sound: SoundMeta | null = null; const cleanTags: string[] = [];
  for (const t of tags || []) { if (typeof t !== 'string') continue; if (t.startsWith('__sound:')) sound = unpack(t.slice(8)); else cleanTags.push(t); }
  return { sound, cleanTags };
}
export function extractSoundFromCaption(raw?: string | null): { cleanCaption: string; sound: SoundMeta | null } {
  const m = raw?.match(/__sound:(\{.*\})/);
  return m ? { cleanCaption: raw!.replace(m[0], '').trim(), sound: unpack(m[1]) } : { cleanCaption: raw || '', sound: null };
}
