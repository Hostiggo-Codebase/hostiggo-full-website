'use client';

import { useCallback, useEffect, useState } from 'react';
import { MapPin, X } from 'lucide-react';
import PopularStays from '@/components/features/PopularStays';
import type { Property } from '@/types';
import { api, mapListingToProperty, type HomeFeedRow } from '@/lib/api';
import { loadHomeFeed } from '@/lib/homeFeed';
import { useAuth } from '@/context/AuthContext';

type GeoState = 'unknown' | 'idle' | 'requesting' | 'granted' | 'denied';

// Remembers the user's choice across refreshes so the banner doesn't nag on
// every page load -- once they've granted or denied, we respect that and
// only ask again if they explicitly clear it (e.g. browser site data reset).
const GEO_CHOICE_KEY = 'hostiggo:geo-choice';

const locate = () =>
  new Promise<{ lat: number; lng: number }>((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(
      // About 1 km is enough for "near you".
      ({ coords }) => resolve({ lat: +coords.latitude.toFixed(2), lng: +coords.longitude.toFixed(2) }),
      reject,
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60 * 60 * 1000 },
    ),
  );

/** For a visitor who already said yes: their position if it comes quickly, else null. */
const knownLocation = async () => {
  if (!navigator.geolocation || localStorage.getItem(GEO_CHOICE_KEY) !== 'granted') return null;
  const quickly = new Promise<null>((resolve) => setTimeout(() => resolve(null), 1000));
  return Promise.race([locate(), quickly]).catch(() => null);
};

const viewAllHref = (row: HomeFeedRow) =>
  row.city ? `/search?destination=${encodeURIComponent(row.city)}` : '/search';

export default function HomeSections({ newest }: { newest: Property[] }) {
  const { userId, loading } = useAuth();
  // The user id is known before the profile has loaded; don't wait for the profile.
  const viewerKnown = !loading || Boolean(userId);
  const [rows, setRows] = useState<HomeFeedRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [geoState, setGeoState] = useState<GeoState>('unknown');

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setRows(await loadHomeFeed(userId, knownLocation));
    } catch (err) {
      console.error('[home] recommendations unavailable:', err);
      setFailed(true);
    }
  }, [userId]);

  useEffect(() => {
    if (viewerKnown) void load();
  }, [viewerKnown, load]);

  useEffect(() => {
    const choice = localStorage.getItem(GEO_CHOICE_KEY);
    setGeoState(choice === 'granted' || choice === 'denied' ? choice : navigator.geolocation ? 'idle' : 'denied');
  }, []);

  const showNearby = async () => {
    setGeoState('requesting');
    try {
      const near = await locate();
      localStorage.setItem(GEO_CHOICE_KEY, 'granted');
      setRows(await api.homeFeed(near));
      setGeoState('granted');
    } catch (err) {
      console.warn('[home] could not use the location:', err);
      const refused = typeof GeolocationPositionError !== 'undefined' && err instanceof GeolocationPositionError && err.code === err.PERMISSION_DENIED;
      if (refused) localStorage.setItem(GEO_CHOICE_KEY, 'denied');
      setGeoState(refused ? 'denied' : 'idle');
    }
  };

  const waiting = !rows && !failed;

  return (
    <div className="container-main py-8 space-y-10">
      {geoState === 'idle' && (
        <div className="bg-figma-navy/5 border border-figma-navy/10 rounded-2xl p-4 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <MapPin className="w-5 h-5 text-figma-navy flex-shrink-0" />
            <p className="text-[13.5px] text-figma-navy font-medium">
              Share your location to see homestays near you first.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              onClick={showNearby}
              className="bg-figma-navy hover:bg-figma-navy/90 text-white text-[13px] font-semibold px-4 py-2 rounded-xl transition-colors"
            >
              Use my location
            </button>
            <button
              onClick={() => {
                // Explicit opt-out without triggering the browser prompt --
                // previously the only way to make this banner go away was
                // clicking "Use my location" and denying the prompt.
                localStorage.setItem(GEO_CHOICE_KEY, 'denied');
                setGeoState('denied');
              }}
              aria-label="Dismiss location prompt"
              className="p-2 rounded-xl text-figma-navy/60 hover:text-figma-navy hover:bg-figma-navy/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {geoState === 'requesting' && <PopularStays title="Finding homestays near you..." properties={[]} isLoading />}

      {waiting && (
        <>
          <PopularStays title="Finding stays for you..." properties={[]} isLoading />
          <PopularStays title="Popular stays" properties={[]} isLoading />
        </>
      )}

      {rows?.map((row) => (
        <PopularStays
          key={`${row.kind}-${row.city ?? ''}`}
          title={row.title}
          properties={row.listings.map(mapListingToProperty)}
          viewAllHref={viewAllHref(row)}
        />
      ))}

      {newest.length > 0 && <PopularStays title="Newest homestays" properties={newest} viewAllHref="/search" />}

      {failed && newest.length === 0 && (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-card py-16 px-6 text-center">
          <p className="text-4xl mb-3">😕</p>
          <h2 className="text-lg font-bold text-gray-800 mb-1">We couldn&apos;t load stays right now</h2>
          <p className="text-sm text-gray-500 mb-6">Something went wrong reaching our listings. Please try again.</p>
          <button onClick={() => void load()} className="btn-primary">
            Try again
          </button>
        </div>
      )}
    </div>
  );
}
