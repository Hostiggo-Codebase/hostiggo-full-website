import { redirect } from 'next/navigation';

// Listing is manual-only (AI import removed); every "List your property" link still lands here.
export default function ListingMethodPage() {
  redirect('/host/list/property-type');
}
