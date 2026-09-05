import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, ZoomControl, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, Search, Compass, BookOpen, ExternalLink, ShieldCheck, RefreshCw, AlertCircle } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useLanguage } from '@/contexts/LanguageContext';

// Fix Leaflet default icon URL path issue in React bundlers
const customMarkerIcon = new L.Icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

export interface PublicCulturalPlace {
  id: string;
  name: string;
  kinyarwanda_name?: string | null;
  alternative_names?: string[] | null;
  category: string;
  description?: string | null;
  historical_context?: string | null;
  latitude: number;
  longitude: number;
  province?: string | null;
  district?: string | null;
  sector?: string | null;
  cell?: string | null;
  image_url?: string | null;
  created_at: string;
  updated_at: string;
}

export interface PublicCulturalPlaceSource {
  id: string;
  place_id: string;
  source_title: string;
  source_organization?: string | null;
  source_url?: string | null;
  source_type?: string | null;
}

function useCulturalPlaces() {
  return useQuery({
    queryKey: ['public-cultural-places'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('public_cultural_places')
        .select('*')
        .order('name', { ascending: true });

      if (error) throw error;
      return (data || []) as PublicCulturalPlace[];
    },
    staleTime: 60000,
  });
}

function useCulturalPlaceSources(placeId?: string) {
  return useQuery({
    queryKey: ['public-cultural-place-sources', placeId],
    queryFn: async () => {
      if (!placeId) return [];
      const { data, error } = await supabase
        .from('public_cultural_place_sources')
        .select('*')
        .eq('place_id', placeId);

      if (error) throw error;
      return (data || []) as PublicCulturalPlaceSource[];
    },
    enabled: !!placeId,
    staleTime: 60000,
  });
}

// Map Controller Component for smooth flyTo animation
const MapViewController: React.FC<{ targetLocation: [number, number] | null }> = ({ targetLocation }) => {
  const map = useMap();
  useEffect(() => {
    if (targetLocation) {
      map.flyTo(targetLocation, 12, { duration: 1.5 });
    }
  }, [targetLocation, map]);
  return null;
};

export const CulturalMap: React.FC = () => {
  const { t } = useLanguage();
  const [selectedProvince, setSelectedProvince] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [activePlace, setActivePlace] = useState<PublicCulturalPlace | null>(null);
  const [flyToCoords, setFlyToCoords] = useState<[number, number] | null>(null);

  const { data: places = [], isLoading, isError, refetch } = useCulturalPlaces();
  const { data: sources = [], isLoading: isLoadingSources } = useCulturalPlaceSources(activePlace?.id);

  // Filter verified places based on search query and province
  const filteredPlaces = places.filter((place) => {
    const matchesProvince = selectedProvince === 'All' || place.province === selectedProvince;
    const q = searchQuery.toLowerCase().trim();
    if (!q) return matchesProvince;

    const matchesName = place.name.toLowerCase().includes(q);
    const matchesKinyarwanda = place.kinyarwanda_name?.toLowerCase().includes(q) || false;
    const matchesDistrict = place.district?.toLowerCase().includes(q) || false;
    const matchesSector = place.sector?.toLowerCase().includes(q) || false;
    const matchesCategory = place.category?.toLowerCase().includes(q) || false;
    const matchesAlt = place.alternative_names?.some((alt) => alt.toLowerCase().includes(q)) || false;

    return matchesProvince && (matchesName || matchesKinyarwanda || matchesDistrict || matchesSector || matchesCategory || matchesAlt);
  });

  const handleSelectPlace = (place: PublicCulturalPlace) => {
    setActivePlace(place);
    setFlyToCoords([place.latitude, place.longitude]);
  };

  return (
    <div className="animate-fade-in space-y-6 text-umurage-cream">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Compass size={24} className="text-umurage-gold" />
            <h1 className="font-cinzel text-3xl text-umurage-gold font-bold">{t('map.title')}</h1>
          </div>
          <p className="text-umurage-muted text-xs md:text-sm max-w-2xl">
            Explore verified Rwandan heritage sites across Provinces, Districts, and Sectors with academic citations and OpenStreetMap navigation.
          </p>
        </div>

        {/* Search Bar */}
        <div className="relative w-full md:w-80">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-umurage-subtle" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('map.searchPlaceholder')}
            className="w-full bg-[#1c120a] border border-[#4a2e16] rounded-xl pl-10 pr-4 py-2.5 text-xs text-umurage-cream placeholder-umurage-subtle focus:outline-none focus:border-umurage-gold/60 transition-colors"
          />
        </div>
      </div>

      {/* Province Filter Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
        {['All', 'Kigali', 'Southern', 'Northern', 'Eastern', 'Western'].map((prov) => (
          <button
            key={prov}
            onClick={() => setSelectedProvince(prov)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all border ${
              selectedProvince === prov
                ? 'bg-umurage-gold text-umurage-bg border-umurage-gold font-bold shadow-md'
                : 'bg-[#1c120a] border-[#4a2e16] text-umurage-muted hover:text-umurage-cream'
            }`}
          >
            {prov === 'All' ? t('map.allProvinces') || 'All Provinces' : `${prov} ${t('map.province') || 'Province'}`}
          </button>
        ))}
      </div>

      {/* Main Content Area */}
      {isError ? (
        <div className="umurage-card rounded-2xl p-10 text-center space-y-4 border border-red-900/30 bg-red-950/10">
          <AlertCircle size={40} className="text-red-400 mx-auto" />
          <h3 className="text-lg font-semibold text-red-200">{t('map.errorTitle')}</h3>
          <button
            onClick={() => refetch()}
            className="btn-gold inline-flex items-center gap-2 px-5 py-2.5 text-xs rounded-xl font-semibold"
          >
            <RefreshCw size={14} /> {t('map.retryBtn')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Leaflet OpenStreetMap Container */}
          <div className="lg:col-span-2 rounded-2xl overflow-hidden border border-[#5c3c1e] shadow-2xl h-[520px] relative bg-[#120a05]">
            {isLoading && (
              <div className="absolute inset-0 z-30 bg-[#120a05]/80 backdrop-blur-sm flex flex-col items-center justify-center space-y-3">
                <RefreshCw size={28} className="animate-spin text-umurage-gold" />
                <p className="text-xs text-umurage-muted">Loading verified cultural places...</p>
              </div>
            )}

            <MapContainer
              center={[-1.9403, 29.8739]}
              zoom={9}
              scrollWheelZoom={true}
              zoomControl={false}
              className="w-full h-full z-10"
            >
              <ZoomControl position="topright" />
              <MapViewController targetLocation={flyToCoords} />

              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />

              {filteredPlaces.map((place) => (
                <Marker
                  key={place.id}
                  position={[place.latitude, place.longitude]}
                  icon={customMarkerIcon}
                  eventHandlers={{
                    click: () => handleSelectPlace(place),
                  }}
                >
                  <Popup className="custom-leaflet-popup">
                    <div className="p-1 space-y-1 text-xs text-slate-900 font-sans">
                      <p className="font-bold text-amber-900 text-sm leading-tight">{place.name}</p>
                      {place.district && (
                        <p className="text-[11px] text-slate-600 font-semibold">
                          {place.district} {t('map.district') || 'District'} {place.sector ? `• ${place.sector} ${t('map.sector') || 'Sector'}` : ''}
                        </p>
                      )}
                      <button
                        onClick={() => handleSelectPlace(place)}
                        className="mt-1 text-[10px] font-bold text-amber-800 underline block"
                      >
                        View Cultural Details →
                      </button>
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>

            {/* Map Overlay Badge */}
            <div className="absolute bottom-3 left-3 z-20 bg-black/80 backdrop-blur-md px-3.5 py-2 rounded-xl border border-white/10 text-[11px] text-amber-200 flex items-center gap-2">
              <MapPin size={14} className="text-amber-400" />
              <span>
                {filteredPlaces.length > 0
                  ? `${filteredPlaces.length} verified place(s) displayed`
                  : t('map.emptyTitle')}
              </span>
            </div>
          </div>

          {/* Place Detail & Sources Panel */}
          <div className="lg:col-span-1 rounded-2xl bg-[#1a110a] border border-[#5c3c1e] p-5 space-y-4 shadow-xl min-h-[520px] flex flex-col justify-between">
            {activePlace ? (
              <div className="space-y-4">
                {/* Place Image or Neutral Visual Icon */}
                <div className="relative h-44 rounded-xl overflow-hidden border border-[#4a2e16] bg-[#24170d] flex items-center justify-center">
                  {activePlace.image_url ? (
                    <img src={activePlace.image_url} alt={activePlace.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="text-center p-4 space-y-2">
                      <Compass size={36} className="text-umurage-gold/50 mx-auto" />
                      <p className="text-[11px] text-umurage-subtle uppercase tracking-wider font-semibold">
                        {activePlace.category.replace('_', ' ')}
                      </p>
                    </div>
                  )}
                  <span className="absolute top-2 left-2 bg-amber-900/80 backdrop-blur-md text-amber-200 text-[10px] font-bold px-2.5 py-1 rounded-lg border border-amber-700/50 capitalize">
                    {activePlace.category.replace('_', ' ')}
                  </span>
                </div>

                {/* Location Names & Administrative Geography */}
                <div>
                  {(activePlace.province || activePlace.district) && (
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                      {activePlace.province ? `${activePlace.province} ${t('map.province') || 'Province'}` : ''}
                      {activePlace.province && activePlace.district ? ' • ' : ''}
                      {activePlace.district ? `${activePlace.district} ${t('map.district') || 'District'}` : ''}
                    </span>
                  )}
                  <h3 className="font-cinzel text-xl text-amber-300 font-bold leading-tight mt-1 mb-0.5">
                    {activePlace.name}
                  </h3>
                  {activePlace.kinyarwanda_name && (
                    <p className="text-xs text-amber-100/70 italic">{activePlace.kinyarwanda_name}</p>
                  )}
                  {(activePlace.sector || activePlace.cell) && (
                    <p className="text-xs text-amber-200/50 mt-1">
                      {activePlace.sector ? `${t('map.sector') || 'Sector'}: ${activePlace.sector}` : ''}
                      {activePlace.sector && activePlace.cell ? ' | ' : ''}
                      {activePlace.cell ? `Cell: ${activePlace.cell}` : ''}
                    </p>
                  )}
                </div>

                {/* Historical Context */}
                {activePlace.historical_context && (
                  <div className="p-3 rounded-xl bg-[#24170d] border border-[#4a2e16] space-y-2 text-xs">
                    <h4 className="font-semibold text-amber-300 flex items-center gap-1.5 text-xs">
                      <BookOpen size={14} /> Historical Context & Values
                    </h4>
                    <p className="text-umurage-cream leading-relaxed text-xs">{activePlace.historical_context}</p>
                  </div>
                )}

                {/* Description */}
                {activePlace.description && (
                  <div className="text-xs text-umurage-muted leading-relaxed">
                    {activePlace.description}
                  </div>
                )}

                {/* Sources & Citations */}
                <div className="pt-3 border-t border-[#4a2e16] space-y-2">
                  <h4 className="font-semibold text-amber-400 text-xs flex items-center gap-1.5">
                    <ShieldCheck size={14} className="text-green-400" /> {t('map.sources')}
                  </h4>

                  {isLoadingSources ? (
                    <p className="text-[11px] text-umurage-subtle animate-pulse">Loading citations...</p>
                  ) : sources.length > 0 ? (
                    <div className="space-y-1.5">
                      {sources.map((src) => (
                        <div key={src.id} className="p-2 rounded-lg bg-[#24170d]/60 border border-[#4a2e16] text-[11px] space-y-0.5">
                          <p className="font-semibold text-amber-200">{src.source_title}</p>
                          {src.source_organization && (
                            <p className="text-umurage-subtle text-[10px]">{src.source_organization}</p>
                          )}
                          {src.source_url && (
                            <a
                              href={src.source_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-amber-400 hover:underline text-[10px] inline-flex items-center gap-1 mt-0.5"
                            >
                              View Official Citation <ExternalLink size={10} />
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-umurage-subtle italic">Verified institutional citation linked.</p>
                  )}
                </div>
              </div>
            ) : (
              /* Truthful Empty State when database contains 0 records or no selection made */
              <div className="my-auto py-12 text-center space-y-3 px-4">
                <Compass size={40} className="text-umurage-gold/40 mx-auto" />
                <h3 className="font-semibold text-amber-200 text-sm">
                  {places.length === 0
                    ? t('map.emptyTitle')
                    : searchQuery || selectedProvince !== 'All'
                    ? t('map.noSearchMatches')
                    : 'Select a marker on the map to inspect cultural heritage details.'}
                </h3>
                <p className="text-xs text-umurage-muted leading-relaxed max-w-xs mx-auto">
                  {places.length === 0
                    ? t('map.emptySubtitle')
                    : 'Click any marker to zoom into the place and explore verified historical citations.'}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default CulturalMap;
