import { useQuery } from '@tanstack/react-query';
import { db } from '@/lib/db';
import type { RwandanCulturalMusic } from '@/data/rwandaCulturalMusic';

export function useCulturalMusic(enabled = true) {
  return useQuery<RwandanCulturalMusic[]>({
    queryKey: ['cultural-music'], enabled, staleTime: 300_000,
    queryFn: async () => { const { data, error } = await db.from<RwandanCulturalMusic>('cultural_music').select().order('title'); if (error) throw new Error(error.message); return data || []; },
  });
}
