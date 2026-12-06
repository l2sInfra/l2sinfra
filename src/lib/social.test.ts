import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { SOCIAL_PROFILES } from "./social";

/**
 * index.html is static markup and cannot import SOCIAL_PROFILES, so its
 * `sameAs` array is a second copy of this list. This test is the only thing
 * stopping the two drifting — add a profile to the footer and forget the
 * structured data and a crawler never learns about it, which is the state the
 * site was already in with `"sameAs": []`.
 */

function organisationGraph(): Record<string, unknown> {
  const html = readFileSync(resolve(__dirname, "../../index.html"), "utf-8");
  const block = html.match(
    /<script type="application\/ld\+json">\s*(\{[\s\S]*?\})\s*<\/script>/,
  );
  expect(block, "index.html has no JSON-LD block").not.toBeNull();
  const graph = JSON.parse(block![1]) as { "@graph": Record<string, unknown>[] };
  const org = graph["@graph"].find((n) => n["@type"] === "RealEstateAgent");
  expect(org, "no RealEstateAgent node in the graph").toBeDefined();
  return org!;
}

describe("the profile list", () => {
  it("carries every profile the business has", () => {
    expect(SOCIAL_PROFILES.map((s) => s.name)).toEqual([
      "Instagram",
      "YouTube",
      "LinkedIn",
    ]);
  });

  it("holds canonical URLs, with no share or tracking parameters", () => {
    // The links as supplied carried ?knvt=…&utm_source=qr from a QR code and
    // ?si=… from a share sheet. Those identify the share, not the profile.
    for (const { name, url } of SOCIAL_PROFILES) {
      const u = new URL(url);
      expect(u.protocol, `${name} must be https`).toBe("https:");
      expect([...u.searchParams.keys()], `${name} carries query params`).toEqual([]);
      expect(u.hash, `${name} carries a fragment`).toBe("");
    }
  });

  it("does not cite a share.google link, which is not a canonical identity", () => {
    const urls = SOCIAL_PROFILES.map((s) => s.url).join(" ");
    expect(urls).not.toContain("share.google");
    expect(urls).not.toContain("searchviewer");
  });
});

describe("index.html declares the same profiles", () => {
  it("has a non-empty sameAs — it was an empty array", () => {
    const sameAs = organisationGraph().sameAs as string[];
    expect(Array.isArray(sameAs)).toBe(true);
    expect(sameAs.length).toBeGreaterThan(0);
  });

  it("matches SOCIAL_PROFILES exactly, in the same order", () => {
    expect(organisationGraph().sameAs).toEqual(SOCIAL_PROFILES.map((s) => s.url));
  });
});
