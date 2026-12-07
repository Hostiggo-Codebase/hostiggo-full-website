// Destination landing pages (/stays/<slug>). A destination only gets an indexable
// page while it has real, live inventory (MIN_INDEXABLE_LISTINGS) -- a page with
// one or two cards is thin content and would hurt more than help. Copy below is
// deliberately modest and factual; the numbers on each page (stay count, price)
// come live from the database, never from here.

export const MIN_INDEXABLE_LISTINGS = 3;

export type Destination = {
  slug: string;
  /** "state" pages gather every stay in a state; the default is a city page. */
  kind?: "city" | "state";
  /** Display name used in headings and titles. */
  name: string;
  /** `locations.district` value(s) that feed this page (case-insensitive). */
  districts: string[];
  state: string;
  /** One-sentence answer-first summary of the place. */
  summary: string;
  /** What visitors typically come here for. */
  knownFor: string[];
  /** Extra sentence on where the stays sit, when the district differs from the name. */
  areaNote?: string;
  /** Slugs of other destinations to cross-link. */
  related: string[];
};

export const DESTINATIONS: Destination[] = [
  {
    slug: "bhopal",
    name: "Bhopal",
    districts: ["Bhopal"],
    state: "Madhya Pradesh",
    summary:
      "Bhopal is the capital of Madhya Pradesh, known as the City of Lakes for the Upper and Lower Lakes at its centre.",
    knownFor: ["The Upper Lake and Lower Lake", "Sanchi Stupa and Bhimbetka rock shelters nearby", "Old-city markets and Mughal-era mosques"],
    related: ["indore", "jaipur"],
  },
  {
    slug: "gurugram",
    name: "Gurugram",
    districts: ["Gurugram"],
    state: "Haryana",
    summary:
      "Gurugram is Haryana's corporate hub next to Delhi, close to Delhi's IGI Airport and a common base for business trips and short stays.",
    knownFor: ["Corporate offices and Cyber Hub", "Close to Delhi's IGI Airport", "Malls, restaurants and nightlife"],
    related: ["delhi", "jaipur"],
  },
  {
    slug: "shimla",
    name: "Shimla",
    districts: ["Shimla", "Kandaghat", "Narkanda"],
    state: "Himachal Pradesh",
    summary:
      "Shimla is the capital of Himachal Pradesh and a classic hill-station break, with stays across the town and the hill roads around it.",
    knownFor: ["The Ridge and Mall Road", "Colonial-era buildings", "Pine and deodar forest walks"],
    areaNote:
      "Our listings here include stays in Shimla town and in nearby hill places such as Kandaghat on the Kalka–Shimla road and Narkanda.",
    related: ["manali", "dehradun"],
  },
  {
    slug: "bengaluru",
    name: "Bengaluru",
    districts: ["Haralur", "Bengaluru", "Bangalore"],
    state: "Karnataka",
    summary:
      "Bengaluru is Karnataka's capital and India's best-known tech city; our stays sit in the Haralur area of south-east Bengaluru.",
    knownFor: ["Tech offices around Sarjapur Road and HSR Layout", "Cafés and breweries", "Pleasant weather through much of the year"],
    areaNote: "Our listings here are in and around Haralur, in south-east Bengaluru.",
    related: [],
  },
  {
    slug: "jammu",
    name: "Jammu",
    districts: ["Jammu"],
    state: "Jammu and Kashmir",
    summary:
      "Jammu, the winter capital of Jammu and Kashmir, is called the City of Temples and is the usual stop on the way to Vaishno Devi in Katra.",
    knownFor: ["Raghunath Temple and Bahu Fort", "Gateway to Vaishno Devi", "Road and rail links into Kashmir"],
    related: ["amritsar", "shimla"],
  },
  {
    slug: "varanasi",
    name: "Varanasi",
    districts: ["Varanasi"],
    state: "Uttar Pradesh",
    summary:
      "Varanasi is one of India's oldest living cities, built along the Ganges and known for its ghats, evening aarti and the Kashi Vishwanath temple.",
    knownFor: ["The Ganga ghats and evening aarti", "Kashi Vishwanath temple", "Sarnath, a short ride away"],
    related: ["agra", "jaipur"],
  },
  {
    slug: "dehradun",
    name: "Dehradun",
    districts: ["Dehradun"],
    state: "Uttarakhand",
    summary:
      "Dehradun is the capital of Uttarakhand, set in the Doon Valley and the usual gateway to Mussoorie and Rishikesh.",
    knownFor: ["Gateway to Mussoorie and Rishikesh", "Forest Research Institute", "Cooler weather and valley views"],
    related: ["shimla", "manali"],
  },
  {
    slug: "jodhpur",
    name: "Jodhpur",
    districts: ["Jodhpur"],
    state: "Rajasthan",
    summary:
      "Jodhpur is Rajasthan's Blue City, dominated by Mehrangarh Fort and known for its old-town lanes and desert-edge setting.",
    knownFor: ["Mehrangarh Fort", "The blue-washed old city", "Clock Tower market"],
    related: ["jaipur", "udaipur"],
  },
  {
    slug: "jaipur",
    name: "Jaipur",
    districts: ["Jaipur"],
    state: "Rajasthan",
    summary:
      "Jaipur is the Pink City and capital of Rajasthan, known for Amber Fort, the City Palace and its bazaars.",
    knownFor: ["Amber Fort and City Palace", "Hawa Mahal", "Bazaars for textiles and jewellery"],
    related: ["jodhpur", "agra"],
  },
];

export const DESTINATIONS_BY_SLUG: Record<string, Destination> = Object.fromEntries(
  DESTINATIONS.map((d) => [d.slug, d]),
);

// Hand-written copy for state pages. A state without an entry here still gets a
// page once it has enough stays, with a plain factual summary.
const STATE_COPY: Record<string, { summary: string; knownFor: string[] }> = {
  Goa: {
    summary:
      "Goa is India's smallest state by area, on the west coast, known for its beaches, Portuguese-era churches and relaxed pace.",
    knownFor: ["Beaches in North and South Goa", "The churches of Old Goa", "Goan seafood and cuisine"],
  },
  "Madhya Pradesh": {
    summary:
      "Madhya Pradesh sits in the middle of India and is known for its historic temples and stupas, lake cities and tiger reserves.",
    knownFor: ["Khajuraho temples and the Sanchi Stupa", "Bhopal's lakes", "Tiger reserves such as Kanha and Bandhavgarh"],
  },
  "Himachal Pradesh": {
    summary:
      "Himachal Pradesh is a mountain state in the western Himalaya, popular for hill-station breaks, pine forests and cool summers.",
    knownFor: ["Hill stations such as Shimla and Manali", "Apple orchards", "Forest walks and mountain views"],
  },
  Uttarakhand: {
    summary:
      "Uttarakhand is a Himalayan state with river towns on the Ganga, hill stations and national parks.",
    knownFor: ["Rishikesh and Haridwar on the Ganga", "Nainital and Mussoorie", "Jim Corbett National Park"],
  },
  Rajasthan: {
    summary:
      "Rajasthan is India's largest state by area, known for its forts, palaces, old cities and the Thar Desert.",
    knownFor: ["Forts and palaces", "Old-city bazaars", "The Thar Desert"],
  },
  "Uttar Pradesh": {
    summary:
      "Uttar Pradesh in north India is home to the Taj Mahal, the ghats of Varanasi and many pilgrimage towns.",
    knownFor: ["The Taj Mahal in Agra", "The ghats of Varanasi", "Mathura and Vrindavan"],
  },
};

/** A state page is a near-duplicate when one city page already holds this share of its stays. */
export const DUPLICATE_SHARE = 0.9;

export type StayPlace = { district?: string | null; state?: string | null };

export type ResolvedDestination = Destination & { count: number; indexable: boolean };

const norm = (v: string | null | undefined) => (v ?? "").trim().toLowerCase();

export const slugify = (name: string) =>
  name.trim().toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

const titleCase = (name: string) => name.trim().replace(/\b[a-z]/g, (c) => c.toUpperCase());

/** Does a stay at this district/state belong on the destination's page? */
export function stayBelongs(d: Destination, place: StayPlace): boolean {
  if (d.kind === "state") return norm(place.state) === norm(d.state);
  if (!d.districts.some((x) => norm(x) === norm(place.district))) return false;
  // The same district name can exist in two states.
  return !place.state || norm(place.state) === norm(d.state);
}

/**
 * Every destination page the site should have, given where the live stays are:
 * the hand-written cities, a page for any other district that has reached
 * MIN_INDEXABLE_LISTINGS, and a page per state with enough stays that is not
 * just a copy of one of its city pages. Pure, so it is unit-tested.
 */
export function buildDestinations(places: StayPlace[]): ResolvedDestination[] {
  const countFor = (d: Destination) => places.filter((p) => stayBelongs(d, p)).length;
  const withCount = (d: Destination): ResolvedDestination => {
    const count = countFor(d);
    return { ...d, count, indexable: count >= MIN_INDEXABLE_LISTINGS };
  };

  const cities = DESTINATIONS.map(withCount);
  const taken = new Set(cities.map((c) => c.slug));
  const stateSlugs = new Set(places.map((p) => slugify(p.state ?? "")));

  // Districts nobody wrote a page for, once they have enough stays. A district
  // named like a state ("Goa", "Delhi") is left to the state page.
  for (const p of places) {
    const district = (p.district ?? "").trim();
    const state = (p.state ?? "").trim();
    if (!district || !state) continue;
    if (cities.some((c) => stayBelongs(c, p))) continue;
    const slug = slugify(district);
    if (!slug || taken.has(slug) || stateSlugs.has(slug)) continue;
    const name = titleCase(district);
    const city = withCount({
      slug,
      name,
      districts: [district],
      state,
      summary: `${name} is in ${state}. Browse the homestays listed there, with all-in nightly prices.`,
      knownFor: [],
      related: [],
    });
    if (!city.indexable) continue;
    cities.push(city);
    taken.add(slug);
  }

  const states: ResolvedDestination[] = [];
  for (const state of [...new Set(places.map((p) => (p.state ?? "").trim()).filter(Boolean))]) {
    const slug = slugify(state);
    if (!slug || taken.has(slug)) continue;
    const copy = STATE_COPY[state];
    const page = withCount({
      slug,
      kind: "state",
      name: state,
      districts: [],
      state,
      summary: copy?.summary ?? `Browse homestays listed across ${state}, with all-in nightly prices.`,
      knownFor: copy?.knownFor ?? [],
      related: [],
    });
    if (!page.indexable) continue;
    const biggestCity = Math.max(
      0,
      ...cities.filter((c) => norm(c.state) === norm(state)).map((c) => c.count),
    );
    if (biggestCity >= page.count * DUPLICATE_SHARE) continue;
    states.push(page);
    taken.add(slug);
  }

  return [...cities, ...states];
}
