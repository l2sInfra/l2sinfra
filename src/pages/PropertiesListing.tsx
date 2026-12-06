import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import type { Property, PropertyType } from "@/lib/database.types";
import { MapPin, BedDouble, Maximize, ArrowRight, Search } from "lucide-react";
import { Navbar } from "@/components/landing/Navbar";
import { Footer } from "@/components/landing/Footer";
import { ContactDock } from "@/components/landing/ContactDock";
import { applySEO } from "@/lib/seo";
import { useQueryState } from "@/lib/use-query-state";
import { SectionError } from "@/components/SectionState";
import { ROUTE_META } from "@/lib/route-meta";
import { JsonLd } from "@/components/JsonLd";
import { breadcrumbSchema } from "@/lib/structured-data";

const typeLabel: Record<PropertyType, string> = {
  residential: "Residential",
  commercial: "Commercial",
  farmhouse_land: "Farmhouse & Land",
};

const cities = ["All Cities", "Gurgaon", "Delhi"];

export default function PropertiesListing() {
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [cityFilter, setCityFilter] = useState("All Cities");

  /**
   * The search term lives in `?q=`, not in component state.
   *
   * index.html claims a SearchAction pointing at /properties?q={term}, which
   * tells Google this URL is a search entry point. Nothing read the parameter,
   * so the claim was false and every result Google tried to send there landed
   * on an unfiltered list. Reading it here makes the claim true, and has the
   * side benefit that a filtered view is now a shareable link.
   *
   * `replace` rather than push: typing six characters should not put six
   * entries in the back button.
   */
  const [searchParams, setSearchParams] = useSearchParams();
  const search = searchParams.get("q") ?? "";
  const setSearch = (value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set("q", value);
    else next.delete("q");
    setSearchParams(next, { replace: true });
  };

  useEffect(() => {
    applySEO(ROUTE_META["/properties"]);
  }, []);

  const { rows: properties, state, retry } = useQueryState<Property>(() =>
    supabase
      .from("properties")
      .select("*")
      .eq("status", "available")
      .order("is_featured", { ascending: false })
      .order("created_at", { ascending: false }),
  );

  const filtered = properties.filter((p) => {
    const matchType = typeFilter === "all" || p.property_type === typeFilter;
    const matchCity = cityFilter === "All Cities" || p.city === cityFilter;
    const matchSearch = search === "" || p.title.toLowerCase().includes(search.toLowerCase()) || p.location.toLowerCase().includes(search.toLowerCase());
    return matchType && matchCity && matchSearch;
  });

  return (
    <>
      <Navbar />
      <main id="main" className="min-h-screen bg-background pt-24">
        <div className="max-w-7xl mx-auto section-padding">
          {/* Header */}
          <div className="text-center mb-12">
            <p className="text-gold-ink text-sm font-semibold tracking-[0.3em] uppercase mb-4">Our Portfolio</p>
            <h1 className="font-heading text-3xl md:text-5xl font-bold text-foreground">
              Premium <span className="text-gradient-gold">Property Listings</span>
            </h1>
            <p className="text-muted-foreground mt-4 max-w-2xl mx-auto">
              Residential, commercial and land across Gurgaon's corridors and Delhi. Pre-launch allocations and resale stock are not listed here — ask us.
            </p>
          </div>

          <JsonLd
            data={breadcrumbSchema([
              { name: "Home", path: "/" },
              { name: "Properties" },
            ])}
          />

          {/* Filters */}
          <div className="flex flex-col md:flex-row gap-4 mb-10">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search by project name or location..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-card border border-border rounded-lg pl-10 pr-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-1"
              />
            </div>
            <div className="flex gap-2 flex-wrap">
              {["all", "residential", "commercial", "farmhouse_land"].map((t) => (
                <button key={t} onClick={() => setTypeFilter(t)} className={`px-4 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${typeFilter === t ? "bg-primary text-primary-foreground" : "bg-card border border-border text-muted-foreground hover:text-foreground"}`}>
                  {t === "all" ? "All Types" : typeLabel[t as PropertyType]}
                </button>
              ))}
            </div>
            <select value={cityFilter} onChange={(e) => setCityFilter(e.target.value)} className="bg-card border border-border rounded-lg px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-1">
              {cities.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>

          {/* Results count */}
          {(state === "ready" || state === "empty") && (
            <p role="status" aria-live="polite" className="text-muted-foreground text-sm mb-6">
              {filtered.length} {filtered.length === 1 ? "property" : "properties"} found
            </p>
          )}

          {/* Grid */}
          {state === "error" ? (
            <SectionError onRetry={retry} what="our listings" />
          ) : state === "loading" ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="bg-card border border-border rounded-2xl overflow-hidden animate-pulse">
                  <div className="h-56 bg-muted" />
                  <div className="p-6 space-y-3">
                    <div className="h-5 bg-muted rounded w-3/4" />
                    <div className="h-4 bg-muted rounded w-1/2" />
                    <div className="h-4 bg-muted rounded w-full" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {filtered.map((prop) => (
                <article key={prop.id} className="group bg-card rounded-2xl overflow-hidden border border-border hover-lift">
                  <div className="relative h-56 overflow-hidden">
                    <img
                      src={prop.image_url}
                      alt={`${prop.title} - ${prop.location}`}
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                      loading="lazy"
                    />
                    <span className="absolute top-4 left-4 bg-primary text-primary-foreground text-xs font-bold px-3 py-1 rounded-full">
                      {typeLabel[prop.property_type]}
                    </span>
                    {prop.is_featured && (
                      <span className="absolute top-4 right-4 bg-secondary/90 backdrop-blur text-xs font-bold px-3 py-1 rounded-full text-secondary-foreground">
                        Featured
                      </span>
                    )}
                  </div>
                  <div className="p-6">
                    <h2 className="font-heading text-lg font-bold text-card-foreground mb-2">{prop.title}</h2>
                    <div className="flex items-center gap-1 text-muted-foreground text-sm mb-3">
                      <MapPin size={14} className="text-gold-ink shrink-0" />
                      {prop.location}
                    </div>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground mb-3">
                      {prop.bedrooms && (
                        <span className="flex items-center gap-1"><BedDouble size={14} /> {prop.bedrooms}</span>
                      )}
                      <span className="flex items-center gap-1"><Maximize size={14} /> {prop.area}</span>
                    </div>
                    <p className="text-muted-foreground text-xs mb-4 line-clamp-2">{prop.features}</p>
                    <div className="flex items-center justify-between">
                      <p className="font-heading text-xl font-bold text-gold-ink">{prop.price}</p>
                      <Link
                        to={`/properties/${prop.slug}`}
                        className="flex items-center gap-1 text-sm font-semibold text-foreground hover:text-gold-ink transition-colors"
                      >
                        View Details <ArrowRight size={14} />
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
              {filtered.length === 0 && (
                <div className="md:col-span-3 text-center py-16 text-muted-foreground">
                  No properties match your filters. <button onClick={() => { setTypeFilter("all"); setCityFilter("All Cities"); setSearch(""); }} className="text-gold-ink hover:underline ml-1">Clear filters</button>
                </div>
              )}
            </div>
          )}
        </div>
      </main>
      <Footer />
      <ContactDock />
    </>
  );
}
