import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { Property } from "@/lib/database.types";

/**
 * The search box reads `?q=`, which is what makes index.html's SearchAction an
 * honest claim.
 *
 * That JSON-LD tells Google /properties?q={search_term_string} is a search
 * entry point. Nothing read the parameter, so every visitor Google sent to a
 * ?q= URL landed on an unfiltered list — the schema asserted a capability the
 * page did not have. These tests fail if the wiring is removed and the claim
 * goes back to being false.
 */

function property(over: Partial<Property> = {}): Property {
  return {
    id: crypto.randomUUID(),
    created_at: "2026-01-05T00:00:00Z",
    updated_at: "2026-01-05T00:00:00Z",
    title: "DLF The Arbour",
    slug: "dlf-the-arbour",
    property_type: "residential",
    location: "Sector 63, Golf Course Extension Road",
    city: "Gurgaon",
    price: "₹7 Cr – ₹10 Cr",
    area: "3,500 – 4,800 sq ft",
    bedrooms: "4 BHK",
    description: "A tower.",
    features: "Pool",
    status: "available",
    developer: "DLF",
    image_url: "https://example.com/a.jpg",
    is_featured: false,
    meta_title: null,
    meta_description: null,
    ...over,
  };
}

const ROWS: Property[] = [
  property({ title: "DLF The Arbour", slug: "dlf-the-arbour" }),
  property({ title: "Sobha Sector 63A", slug: "sobha-63a", developer: "Sobha" }),
  property({
    title: "Trump Towers Delhi",
    slug: "trump-towers-delhi",
    city: "Delhi",
    location: "Central Delhi",
  }),
];

/**
 * The real query chains .order() twice and is awaited at the end, so the stub
 * has to be a thenable that keeps returning itself rather than resolving on
 * the first terminal-looking call.
 */
vi.mock("@/lib/supabase", () => {
  const chain: Record<string, unknown> = {
    select: () => chain,
    eq: () => chain,
    order: () => chain,
    then: (resolve: (r: { data: Property[]; error: null }) => unknown) =>
      Promise.resolve({ data: ROWS, error: null }).then(resolve),
  };
  return { supabase: { from: () => chain } };
});

async function renderAt(url: string) {
  const { default: PropertiesListing } = await import("./PropertiesListing");
  const view = render(
    <MemoryRouter initialEntries={[url]}>
      <PropertiesListing />
    </MemoryRouter>,
  );
  await waitFor(() => expect(screen.getByRole("status")).toBeInTheDocument());
  return view;
}

describe("/properties?q=", () => {
  it("shows every listing when there is no q", async () => {
    await renderAt("/properties");
    expect(screen.getByRole("status")).toHaveTextContent("3 properties found");
  });

  it("filters on a project name from the URL alone", async () => {
    await renderAt("/properties?q=arbour");
    expect(screen.getByRole("status")).toHaveTextContent("1 property found");
    expect(screen.getByText("DLF The Arbour")).toBeInTheDocument();
    expect(screen.queryByText("Trump Towers Delhi")).not.toBeInTheDocument();
  });

  it("filters on a location too, not just the title", async () => {
    await renderAt("/properties?q=Golf Course");
    expect(screen.getByRole("status")).toHaveTextContent("2 properties found");
  });

  it("puts the term in the search box, so the UI reflects the URL", async () => {
    await renderAt("/properties?q=sobha");
    expect(screen.getByPlaceholderText(/Search by project name/i)).toHaveValue("sobha");
  });

  it("reports no matches rather than an empty page", async () => {
    await renderAt("/properties?q=nonexistent-project");
    expect(screen.getByRole("status")).toHaveTextContent("0 properties found");
    expect(screen.getByText(/No properties match your filters/i)).toBeInTheDocument();
  });
});
