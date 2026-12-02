/**
 * Structured data builders.
 *
 * Until now the only JSON-LD on the site was the organisation graph in
 * index.html and two FAQPage blocks. Property and insight pages — the ~70 URLs
 * that carry the long-tail search traffic — described themselves to a crawler
 * with nothing but a title and a description.
 *
 * ---------------------------------------------------------------------------
 * WHAT IS AND IS NOT EMITTED, AND WHY
 * ---------------------------------------------------------------------------
 *
 * `properties.price`, `.area` and `.bedrooms` are free text written by hand in
 * the admin console — "₹7 Cr – ₹10 Cr", "3,500 – 4,800 sq ft", "4 BHK". None of
 * them is a number, and a price is usually a RANGE rather than a figure.
 *
 * Structured data is a claim made to a search engine in a machine-readable
 * form, which makes a wrong number worse than an absent one: it can surface in
 * a result, and Google's own guidance treats marked-up data that contradicts
 * the page as a manual-action risk. So every parser here is strict and returns
 * null on anything it does not recognise exactly, and every builder omits the
 * property rather than guessing or defaulting. "Price on request" produces no
 * offer, not a zero. See structured-data.test.ts, which asserts the omissions
 * as carefully as it asserts the parses — those are the cases that matter.
 *
 * The organisation is referenced by @id rather than restated, so a change to
 * the address or telephone in index.html does not have to be mirrored here.
 */
import { SITE_ORIGIN } from "./seo";
import type { BlogPost, Property } from "./database.types";

const ORG_ID = `${SITE_ORIGIN}/#organization`;

/** Indian-English money shorthand. Cr = crore (10^7), L/lakh = 10^5. */
const UNIT_MULTIPLIER: Record<string, number> = {
  cr: 1e7,
  crore: 1e7,
  crores: 1e7,
  l: 1e5,
  lac: 1e5,
  lacs: 1e5,
  lakh: 1e5,
  lakhs: 1e5,
};

/**
 * Pull the numbers out of a hand-written price string.
 *
 * Accepts a single figure ("₹7 Cr") or a range ("₹7 Cr – ₹10 Cr", "₹7–10 Cr"),
 * with or without the currency symbol, with either hyphen or en/em dash, and
 * with the unit stated once or twice. Returns null for anything else —
 * "Price on request", "₹7 Cr onwards", an empty string, a bare number with no
 * unit — because a number without a unit could be rupees or crores and the
 * difference is seven orders of magnitude.
 */
export function parsePriceRange(
  raw: string | null | undefined,
): { min: number; max: number } | null {
  if (!raw) return null;
  const s = raw.trim().toLowerCase().replace(/[₹,\s]/g, "");
  if (!s) return null;

  const unit = `(cr|crores?|l|lacs?|lakhs?)`;
  // "7cr-10cr" — unit on both sides.
  const both = s.match(new RegExp(`^(\\d+(?:\\.\\d+)?)${unit}[-–—](\\d+(?:\\.\\d+)?)${unit}$`));
  if (both) {
    const min = parseFloat(both[1]) * UNIT_MULTIPLIER[both[2]];
    const max = parseFloat(both[3]) * UNIT_MULTIPLIER[both[4]];
    return max >= min ? { min, max } : null;
  }
  // "7-10cr" — unit stated once, applying to both.
  const shared = s.match(new RegExp(`^(\\d+(?:\\.\\d+)?)[-–—](\\d+(?:\\.\\d+)?)${unit}$`));
  if (shared) {
    const m = UNIT_MULTIPLIER[shared[3]];
    const min = parseFloat(shared[1]) * m;
    const max = parseFloat(shared[2]) * m;
    return max >= min ? { min, max } : null;
  }
  // "7cr" — a single figure.
  const single = s.match(new RegExp(`^(\\d+(?:\\.\\d+)?)${unit}$`));
  if (single) {
    const v = parseFloat(single[1]) * UNIT_MULTIPLIER[single[2]];
    return { min: v, max: v };
  }
  return null;
}

/**
 * Pull square footage out of a hand-written area string.
 *
 * "3,500 – 4,800 sq ft" or "3500 sqft". Square feet only: the listings are
 * written in sq ft, and silently treating "250 sq m" as 250 sq ft would be a
 * tenfold error. Returns null if the unit is absent or anything else.
 */
export function parseAreaSqft(
  raw: string | null | undefined,
): { min: number; max: number } | null {
  if (!raw) return null;
  const s = raw.trim().toLowerCase().replace(/[,\s]/g, "");
  const unit = `(?:sqft|sq\\.ft\\.?|sqfeet|squarefeet|sft)`;
  const range = s.match(new RegExp(`^(\\d+(?:\\.\\d+)?)[-–—](\\d+(?:\\.\\d+)?)${unit}$`));
  if (range) {
    const min = parseFloat(range[1]);
    const max = parseFloat(range[2]);
    return max >= min ? { min, max } : null;
  }
  const single = s.match(new RegExp(`^(\\d+(?:\\.\\d+)?)${unit}$`));
  if (single) {
    const v = parseFloat(single[1]);
    return { min: v, max: v };
  }
  return null;
}

/**
 * Bedroom count from a configuration string: "4 BHK" → 4.
 *
 * Returns null for "3 & 4 BHK", "Studio", "4 BHK + study" — anything that is
 * not one unambiguous integer. numberOfRooms takes a single value, and
 * reporting 3 for a listing that offers 3 and 4 is a wrong claim, not a
 * rounding.
 */
export function parseBedrooms(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const m = raw.trim().toLowerCase().match(/^(\d{1,2})\s*bhk$/);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  return n > 0 ? n : null;
}

export interface Crumb {
  name: string;
  /** Path beginning with "/". Omitted on the final crumb, which is this page. */
  path?: string;
}

/**
 * BreadcrumbList for the trail a visitor can already see.
 *
 * Google requires the markup to match the visible breadcrumb, so callers pass
 * the same trail they render rather than a second, hand-kept copy. The last
 * item carries no `item` URL — it is the current page.
 */
export function breadcrumbSchema(trail: Crumb[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      ...(c.path ? { item: `${SITE_ORIGIN}${c.path}` } : {}),
    })),
  };
}

/**
 * A property listing.
 *
 * Modelled as a RealEstateListing (a WebPage subtype, which is what the URL
 * actually is) wrapping an Accommodation for the thing being sold. The price
 * rides on an Offer only when it parsed; `availability` is mapped from the
 * listing status so a sold unit does not advertise itself as for sale.
 */
export function propertySchema(p: Property) {
  const url = `${SITE_ORIGIN}/properties/${p.slug}`;
  const price = parsePriceRange(p.price);
  const area = parseAreaSqft(p.area);
  const rooms = parseBedrooms(p.bedrooms);

  const availability =
    p.status === "available"
      ? "https://schema.org/InStock"
      : p.status === "under_negotiation"
        ? "https://schema.org/LimitedAvailability"
        : "https://schema.org/SoldOut";

  const amenities = p.features
    .split(",")
    .map((f) => f.trim())
    .filter(Boolean)
    .map((name) => ({
      "@type": "LocationFeatureSpecification",
      name,
      value: true,
    }));

  const accommodation: Record<string, unknown> = {
    "@type": p.property_type === "residential" ? "Apartment" : "Accommodation",
    name: p.title,
    description: p.description,
    address: {
      "@type": "PostalAddress",
      streetAddress: p.location,
      addressLocality: p.city,
      addressRegion: "Haryana",
      addressCountry: "IN",
    },
  };
  if (rooms !== null) accommodation.numberOfRooms = rooms;
  if (area) {
    accommodation.floorSize = {
      "@type": "QuantitativeValue",
      ...(area.min === area.max
        ? { value: area.min }
        : { minValue: area.min, maxValue: area.max }),
      unitCode: "FTK", // UN/CEFACT code for square foot
    };
  }
  if (amenities.length) accommodation.amenityFeature = amenities;

  const listing: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "RealEstateListing",
    "@id": url,
    url,
    name: p.meta_title || p.title,
    description: p.meta_description || p.description,
    image: p.image_url,
    datePosted: p.created_at,
    provider: { "@id": ORG_ID },
    about: accommodation,
  };

  if (price) {
    listing.offers = {
      "@type": "Offer",
      availability,
      priceCurrency: "INR",
      ...(price.min === price.max
        ? { price: price.min }
        : {
            priceSpecification: {
              "@type": "PriceSpecification",
              priceCurrency: "INR",
              minPrice: price.min,
              maxPrice: price.max,
            },
          }),
      seller: { "@id": ORG_ID },
    };
  }

  return listing;
}

/**
 * An insight article.
 *
 * Fully grounded, unlike the property schema: blog_posts carries a real author,
 * published_at and updated_at, so headline, byline and both dates are the
 * stored values rather than anything derived.
 */
export function postSchema(b: BlogPost) {
  const url = `${SITE_ORIGIN}/insights/${b.slug}`;
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "@id": url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    url,
    headline: b.meta_title || b.title,
    description: b.meta_description || b.excerpt,
    image: b.image_url,
    datePublished: b.published_at,
    dateModified: b.updated_at || b.published_at,
    author: { "@type": "Person", name: b.author },
    publisher: { "@id": ORG_ID },
    ...(b.tags?.length ? { keywords: b.tags.join(", ") } : {}),
  };
}
