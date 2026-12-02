import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { BlogPost, Property } from "@/lib/database.types";

/**
 * Proves the structured data reaches the DOM, not merely that the builders
 * return the right object.
 *
 * structured-data.test.ts tests the builders in isolation, which would stay
 * green if nobody rendered them — the schema was absent from these two page
 * types for the whole life of the site while every test passed. This renders
 * the real page component and reads the script tags back out.
 *
 * It also can't be prerendered into a local build: scripts/prerender.mjs needs
 * live Supabase credentials to enumerate slugs, so property and insight pages
 * are skipped in a local build and the built HTML proves nothing about them.
 */

const property: Property = {
  id: "p1",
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
  features: "Private terraces, Rooftop infinity pool",
  status: "available",
  developer: "DLF",
  image_url: "https://example.com/arbour.jpg",
  is_featured: true,
  meta_title: null,
  meta_description: null,
};

const post: BlogPost = {
  id: "b1",
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-03-02T00:00:00Z",
  title: "Gurgaon luxury market, 2026",
  slug: "gurgaon-luxury-market-2026",
  excerpt: "Corridor-by-corridor pricing.",
  content: "<p>Body copy.</p>",
  author: "Deepak Yadav",
  published_at: "2026-02-10T00:00:00Z",
  image_url: "https://example.com/post.jpg",
  is_published: true,
  meta_title: null,
  meta_description: null,
  tags: ["Gurgaon"],
};

/** Whatever row `single()` should resolve with for the next render. */
let row: Property | BlogPost = property;

vi.mock("@/lib/supabase", () => {
  const chain = {
    select: () => chain,
    eq: () => chain,
    single: () => Promise.resolve({ data: row, error: null }),
  };
  return { supabase: { from: () => chain } };
});

/** Every JSON-LD block on the page, parsed. */
function schemas(container: HTMLElement): Record<string, unknown>[] {
  return Array.from(
    container.ownerDocument.querySelectorAll('script[type="application/ld+json"]'),
  ).map((s) => JSON.parse(s.textContent!) as Record<string, unknown>);
}

function typesOf(container: HTMLElement): string[] {
  return schemas(container).map((s) => String(s["@type"]));
}

beforeEach(() => {
  vi.resetModules();
});

describe("property page structured data", () => {
  it("renders the listing and breadcrumb schema into the page", async () => {
    row = property;
    const { default: PropertyDetail } = await import("./PropertyDetail");
    const { container } = render(
      <MemoryRouter initialEntries={[`/properties/${property.slug}`]}>
        <Routes>
          <Route path="/properties/:slug" element={<PropertyDetail />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1, name: property.title })).toBeInTheDocument(),
    );

    expect(typesOf(container)).toEqual(
      expect.arrayContaining(["RealEstateListing", "BreadcrumbList"]),
    );

    const listing = schemas(container).find((s) => s["@type"] === "RealEstateListing")!;
    expect(listing).toMatchObject({
      url: `https://www.l2sinfra.com/properties/${property.slug}`,
      offers: { availability: "https://schema.org/InStock" },
    });
  });

  it("the breadcrumb schema matches the breadcrumb a visitor can see", async () => {
    row = property;
    const { default: PropertyDetail } = await import("./PropertyDetail");
    const { container } = render(
      <MemoryRouter initialEntries={[`/properties/${property.slug}`]}>
        <Routes>
          <Route path="/properties/:slug" element={<PropertyDetail />} />
        </Routes>
      </MemoryRouter>,
    );
    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1, name: property.title })).toBeInTheDocument(),
    );

    const crumbs = schemas(container).find((s) => s["@type"] === "BreadcrumbList")!;
    const names = (crumbs.itemListElement as { name: string }[]).map((i) => i.name);
    expect(names).toEqual(["Home", "Properties", property.title]);

    // Google requires the markup to agree with the rendered trail. Each name
    // other than the current page is a link the visitor can actually see —
    // getAll, because the navbar links to Properties as well as the breadcrumb.
    expect(screen.getAllByRole("link", { name: "Home" }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link", { name: "Properties" }).length).toBeGreaterThan(0);
  });

  it("omits the offer entirely when the price is not a figure", async () => {
    row = { ...property, price: "Price on request" };
    const { default: PropertyDetail } = await import("./PropertyDetail");
    const { container } = render(
      <MemoryRouter initialEntries={[`/properties/${property.slug}`]}>
        <Routes>
          <Route path="/properties/:slug" element={<PropertyDetail />} />
        </Routes>
      </MemoryRouter>,
    );
    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1, name: property.title })).toBeInTheDocument(),
    );

    const listing = schemas(container).find((s) => s["@type"] === "RealEstateListing")!;
    expect(listing).not.toHaveProperty("offers");
  });
});

describe("insight page structured data", () => {
  it("renders BlogPosting and breadcrumb schema with the stored byline", async () => {
    row = post;
    const { default: BlogPost } = await import("./BlogPost");
    const { container } = render(
      <MemoryRouter initialEntries={[`/insights/${post.slug}`]}>
        <Routes>
          <Route path="/insights/:slug" element={<BlogPost />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1, name: post.title })).toBeInTheDocument(),
    );

    expect(typesOf(container)).toEqual(
      expect.arrayContaining(["BlogPosting", "BreadcrumbList"]),
    );

    const article = schemas(container).find((s) => s["@type"] === "BlogPosting")!;
    expect(article).toMatchObject({
      headline: post.title,
      author: { "@type": "Person", name: "Deepak Yadav" },
      datePublished: "2026-02-10T00:00:00Z",
      dateModified: "2026-03-02T00:00:00Z",
    });
  });
});
