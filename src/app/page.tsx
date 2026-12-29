import type { Metadata } from 'next';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import HeroSection from '@/components/features/HeroSection';
import HomeSections from '@/components/features/HomeSections';
import { mapListingToProperty } from '@/lib/api';
import { getCachedNewestHotels } from '@/lib/services/cached-reference-data';

export const metadata: Metadata = {
  title: 'Hostiggo | Book Homestays, Villas & Holiday Homes in India',
  description:
    'Book homestays, villas and holiday homes across India. Compare all-in nightly prices, see exact refund dates, pay securely and get booking updates on WhatsApp.',
  alternates: {
    canonical: '/',
  },
};

// Both Supabase clients (src/lib/supabase.ts, supabase-admin.ts) force
// `cache: "no-store"` on every fetch -- a deliberate earlier fix for an
// unrelated stale-cache bug. That's incompatible with static
// generation/ISR (`export const revalidate`): Next disallows a no-store
// fetch during a prerender pass and throws "Dynamic server usage", which
// briefly broke this page in production the first time this was tried
// with `force-dynamic` as a workaround -- but that traded away the fully
// static, edge-cached shell for a per-request serverless render, which
// pays a cold-start tax on the first hit after the function goes idle
// (measured live: ~850ms TTFB cold vs ~80ms warm).
//
// The real fix: getCachedNewestHotels reads through
// supabaseCacheable (src/lib/supabase.ts), which doesn't force no-store --
// unstable_cache's own revalidate window is already the freshness
// guarantee, so the inner no-store was redundant here. That makes this page static-generation-safe again, so ISR
// (ready HTML served from cache, regenerated in the background) is back
// on the table instead of a cold lambda on every idle-then-visit.
export const revalidate = 60;

// "Newest homestays" is the one home row read straight from the database, and
// it ships in the page's HTML. Every other row is personal, so HomeSections
// loads it in the browser from the recommendation service.
export default async function HomePage() {
  const newest = await getCachedNewestHotels(8)
    .then((rows) => rows.map(mapListingToProperty).filter((item) => item.id))
    .catch((err) => {
      console.error('[home] failed to load newest listings:', err);
      return [];
    });

  return (
    <>
      <div className="min-h-screen bg-figma-cream">
        <Navbar />
        <HeroSection />
        <HomeSections newest={newest} />
        <Footer />
      </div>
    </>
  );
}
