import { describe, it, expect } from "vitest";
import {
  parsePriceRange,
  parseAreaSqft,
  parseBedrooms,
  breadcrumbSchema,
  propertySchema,
  postSchema,
} from "./structured-data";
import type { BlogPost, Property } from "./database.types";

const CR = 1e7;
const L = 1e5;

describe("parsePriceRange", () => {
  it("reads the formats the listings actually use", () => {
    // These three are copied from the seed data in supabase-schema.sql.
    expect(parsePriceRange("₹7 Cr – ₹10 Cr")).toEqual({ min: 7 * CR, max: 10 * CR });
    expect(parsePriceRange("₹4 Cr – ₹6.5 Cr")).toEqual({ min: 4 * CR, max: 6.5 * CR });
    expect(parsePriceRange("₹12 Cr")).toEqual({ min: 12 * CR, max: 12 * CR });
  });

  it("accepts the unit stated once, and either kind of dash", () => {
    expect(parsePriceRange("₹7–10 Cr")).toEqual({ min: 7 * CR, max: 10 * CR });
    expect(parsePriceRange("7-10 Cr")).toEqual({ min: 7 * CR, max: 10 * CR });
    expect(parsePriceRange("₹7 Cr — ₹10 Cr")).toEqual({ min: 7 * CR, max: 10 * CR });
  });

  it("handles lakhs as well as crores", () => {
    expect(parsePriceRange("₹85 Lakh")).toEqual({ min: 85 * L, max: 85 * L });
    expect(parsePriceRange("₹50 L – ₹90 L")).toEqual({ min: 50 * L, max: 90 * L });
  });

  // The important half. Each of these would put a wrong number in front of a
  // search engine if the parser guessed instead of refusing.
  it("refuses anything it cannot read exactly", () => {
    expect(parsePriceRange("Price on request")).toBeNull();
    expect(parsePriceRange("₹7 Cr onwards")).toBeNull();
    expect(parsePriceRange("Starting ₹7 Cr")).toBeNull();
    expect(parsePriceRange("₹7 Cr+")).toBeNull();
    expect(parsePriceRange("POA")).toBeNull();
    expect(parsePriceRange("")).toBeNull();
    expect(parsePriceRange("   ")).toBeNull();
    expect(parsePriceRange(null)).toBeNull();
    expect(parsePriceRange(undefined)).toBeNull();
  });

  it("refuses a bare number — the unit is the whole meaning", () => {
    // 70000000 rupees and 70000000 crore differ by seven orders of magnitude.
    expect(parsePriceRange("70000000")).toBeNull();
    expect(parsePriceRange("₹70000000")).toBeNull();
    expect(parsePriceRange("7")).toBeNull();
  });

  it("refuses a backwards range rather than silently swapping it", () => {
    expect(parsePriceRange("₹10 Cr – ₹7 Cr")).toBeNull();
  });
});

describe("parseAreaSqft", () => {
  it("reads the seeded formats", () => {
    expect(parseAreaSqft("3,500 – 4,800 sq ft")).toEqual({ min: 3500, max: 4800 });
    expect(parseAreaSqft("2,200 – 3,500 sq ft")).toEqual({ min: 2200, max: 3500 });
    expect(parseAreaSqft("4200 sqft")).toEqual({ min: 4200, max: 4200 });
  });

  it("refuses a unit it would have to convert, or none at all", () => {
    // 250 sq m is ~2690 sq ft. Treating it as 250 is a tenfold error.
    expect(parseAreaSqft("250 sq m")).toBeNull();
    expect(parseAreaSqft("2 acres")).toBeNull();
    expect(parseAreaSqft("3500")).toBeNull();
    expect(parseAreaSqft("On request")).toBeNull();
    expect(parseAreaSqft(null)).toBeNull();
  });
});

describe("parseBedrooms", () => {
  it("reads one unambiguous configuration", () => {
    expect(parseBedrooms("4 BHK")).toBe(4);
    expect(parseBedrooms("3bhk")).toBe(3);
  });

  it("refuses a configuration that is not a single number", () => {
    expect(parseBedrooms("3 & 4 BHK")).toBeNull();
    expect(parseBedrooms("4 BHK + study")).toBeNull();
    expect(parseBedrooms("Studio")).toBeNull();
    expect(parseBedrooms("Plot")).toBeNull();
    expect(parseBedrooms(null)).toBeNull();
  });
});

describe("breadcrumbSchema", () => {
  it("numbers from 1 and leaves the current page without a URL", () => {
    const s = breadcrumbSchema([
      { name: "Home", path: "/" },
      { name: "Properties", path: "/properties" },
      { name: "DLF The Arbour" },
    ]);
    expect(s.itemListElement).toHaveLength(3);
    expect(s.itemListElement[0]).toMatchObject({ position: 1, item: "https://www.l2sinfra.com/" });
    expect(s.itemListElement[1]).toMatchObject({ position: 2, item: "https://www.l2sinfra.com/properties" });
    expect(s.itemListElement[2]).toMatchObject({ position: 3, name: "DLF The Arbour" });
    expect(s.itemListElement[2]).not.toHaveProperty("item");
  });
});

const property: Property = {
  id: "1",
  created_at: "2026-01-05T00:00:00Z",
  updated_at: "2026-02-01T00:00:00Z",
  title: "DLF The Arbour",
  slug: "dlf-the-arbour-sector-63-gurgaon",
  property_type: "residential",
  location: "Sector 63, Golf Course Extension Road",
  city: "Gurgaon",
  price: "₹7 Cr – ₹10 Cr",
  area: "3,500 – 4,800 sq ft",
  bedrooms: "4 BHK",
  description: "An ultra-luxury residential tower.",
  features: "Private terraces, Rooftop infinity pool, Golf simulator",
  status: "available",
  developer: "DLF",
  image_url: "https://example.com/arbour.jpg",
  is_featured: true,
  meta_title: null,
  meta_description: null,
};

describe("propertySchema", () => {
  it("describes a fully-parseable listing", () => {
    const s = propertySchema(property);
    expect(s).toMatchObject({
      "@type": "RealEstateListing",
      url: "https://www.l2sinfra.com/properties/dlf-the-arbour-sector-63-gurgaon",
      about: {
        numberOfRooms: 4,
        floorSize: { minValue: 3500, maxValue: 4800, unitCode: "FTK" },
      },
      offers: {
        availability: "https://schema.org/InStock",
        priceSpecification: {
          minPrice: 7 * CR,
          maxPrice: 10 * CR,
          priceCurrency: "INR",
        },
      },
    });
    expect(s).toHaveProperty("about.amenityFeature.length", 3);
  });

  it("references the organisation rather than restating its details", () => {
    // The address and telephone live in index.html. Two copies drift.
    const s = JSON.stringify(propertySchema(property));
    expect(s).toContain("https://www.l2sinfra.com/#organization");
    expect(s).not.toContain("PostalAddress\",\"streetAddress\":\"R5-UGF-13");
  });

  it("emits NO offer at all when the price is not a figure", () => {
    const s = propertySchema({ ...property, price: "Price on request" });
    expect(s).not.toHaveProperty("offers");
    // and does not fall back to a zero, which would read as free.
    expect(JSON.stringify(s)).not.toContain('"price":0');
  });

  it("omits room count and floor size rather than guessing them", () => {
    const s = propertySchema({
      ...property,
      bedrooms: "3 & 4 BHK",
      area: "On request",
    });
    expect(s).not.toHaveProperty("about.numberOfRooms");
    expect(s).not.toHaveProperty("about.floorSize");
  });

  it("does not advertise a sold unit as available", () => {
    expect(propertySchema({ ...property, status: "sold" })).toHaveProperty(
      "offers.availability",
      "https://schema.org/SoldOut",
    );
    expect(
      propertySchema({ ...property, status: "under_negotiation" }),
    ).toHaveProperty("offers.availability", "https://schema.org/LimitedAvailability");
  });

  it("uses a single price, not a range, when the two ends agree", () => {
    const s = propertySchema({ ...property, price: "₹12 Cr" });
    expect(s).toHaveProperty("offers.price", 12 * CR);
    expect(s).not.toHaveProperty("offers.priceSpecification");
  });
});

const post: BlogPost = {
  id: "1",
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-03-02T00:00:00Z",
  title: "Gurgaon luxury market, 2026",
  slug: "gurgaon-luxury-market-2026",
  excerpt: "Corridor-by-corridor pricing.",
  content: "<p>…</p>",
  author: "Deepak Yadav",
  published_at: "2026-02-10T00:00:00Z",
  image_url: "https://example.com/post.jpg",
  is_published: true,
  meta_title: null,
  meta_description: null,
  tags: ["Gurgaon", "Market"],
};

describe("postSchema", () => {
  it("carries the stored byline and both dates", () => {
    expect(postSchema(post)).toMatchObject({
      "@type": "BlogPosting",
      author: { "@type": "Person", name: "Deepak Yadav" },
      datePublished: "2026-02-10T00:00:00Z",
      dateModified: "2026-03-02T00:00:00Z",
      keywords: "Gurgaon, Market",
    });
  });

  it("falls back to the publish date when nothing has been edited", () => {
    expect(postSchema({ ...post, updated_at: "" })).toHaveProperty(
      "dateModified",
      "2026-02-10T00:00:00Z",
    );
  });

  it("omits keywords when there are no tags", () => {
    expect(postSchema({ ...post, tags: null })).not.toHaveProperty("keywords");
    expect(postSchema({ ...post, tags: [] })).not.toHaveProperty("keywords");
  });
});
