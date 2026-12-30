/** Music people may add to their stories. The list lives in the cultural_music table; add only recordings you may use. */
export interface RwandanCulturalMusic {
  id: string; title: string; artist: string | null; category: string | null; description: string | null; duration: string | null; audio_url: string | null; cover_url?: string | null;
  permission_status: 'AVAILABLE_TO_USE' | 'LICENSING_REQUIRED'; license?: string | null; source_name?: string | null;
}
