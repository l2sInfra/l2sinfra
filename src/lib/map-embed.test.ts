import { describe, it, expect } from "vitest";
import { googleMapsEmbedUrl, addressMapUrl, officeMapUrl } from "./map-embed";
import { OFFICE_ADDRESS, OFFICE_MAP_EMBED } from "./site-contact";

/**
 * The map URL is admin-written and goes straight into an iframe src, which is
 * the trust boundary this file guards. PropertyDetail.tsx carries the lesson in
 * a comment: a validator that falls through to trusting its input is worse than
 * none, because `javascript:...` in a video URL once executed in our origin.
 * So the refusals below matter more than the acceptances.
 */

const EMBED =
  "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3507.2!2d77.07!3d28.42";

describe("the embed the site actually ships", () => {
  it("is accepted by the validator", () => {
    // A fixture passing proves nothing about the value in production. This
    // asserts the committed embed itself survives the guard — otherwise the
    // map silently falls back to geocoding the address.
    expect(googleMapsEmbedUrl(OFFICE_MAP_EMBED)).toBe(OFFICE_MAP_EMBED);
  });

  it("is what the Contact section frames", () => {
    expect(officeMapUrl(OFFICE_MAP_EMBED, OFFICE_ADDRESS)).toBe(OFFICE_MAP_EMBED);
  });

  it("points at M3M Corner Walk, not the old Sector 63 office", () => {
    expect(decodeURIComponent(OFFICE_MAP_EMBED)).toContain("M3M Corner Walk");
    expect(OFFICE_MAP_EMBED).not.toMatch(/Bani|Banni|Sector.63/i);
  });
});

describe("googleMapsEmbedUrl accepts what actually frames", () => {
  it("takes the Share → Embed a map URL", () => {
    expect(googleMapsEmbedUrl(EMBED)).toBe(EMBED);
  });

  it("takes a query URL with output=embed", () => {
    const q = "https://www.google.com/maps?q=M3M+Cornerwalk&output=embed";
    expect(googleMapsEmbedUrl(q)).toBe(q);
  });

  it("takes the whole <iframe> tag Google's dialog hands you", () => {
    // Nobody should have to edit markup by hand to use this field.
    const pasted = `<iframe src="${EMBED}" width="600" height="450" style="border:0" loading="lazy"></iframe>`;
    expect(googleMapsEmbedUrl(pasted)).toBe(EMBED);
  });

  it("tolerates surrounding whitespace and single quotes", () => {
    expect(googleMapsEmbedUrl(`  ${EMBED}  `)).toBe(EMBED);
    expect(googleMapsEmbedUrl(`<iframe src='${EMBED}'></iframe>`)).toBe(EMBED);
  });
});

describe("googleMapsEmbedUrl refuses everything else", () => {
  it("refuses a share link, which renders a blank box", () => {
    // These are the URLs a person is most likely to paste, and they cannot be
    // framed — Google sends X-Frame-Options on them.
    expect(googleMapsEmbedUrl("https://maps.app.goo.gl/AbCdEf123")).toBeNull();
    expect(googleMapsEmbedUrl("https://goo.gl/maps/AbCdEf123")).toBeNull();
    expect(
      googleMapsEmbedUrl("https://www.google.com/maps/place/M3M+Cornerwalk/@28.4,77.0,17z"),
    ).toBeNull();
  });

  it("refuses a host the CSP would block even if the path looks right", () => {
    // frame-src allows www.google.com and not maps.google.com.
    expect(googleMapsEmbedUrl("https://maps.google.com/maps/embed?pb=!1m18")).toBeNull();
  });

  it("cannot be fooled by a host that merely starts with the real one", () => {
    expect(
      googleMapsEmbedUrl("https://www.google.com.evil.test/maps/embed?pb=!1m18"),
    ).toBeNull();
    expect(
      googleMapsEmbedUrl("https://evil.test/https://www.google.com/maps/embed?pb=1"),
    ).toBeNull();
  });

  it("refuses a dangerous scheme", () => {
    expect(googleMapsEmbedUrl("javascript:alert(1)")).toBeNull();
    expect(googleMapsEmbedUrl("javascript:alert(1)//www.google.com/maps/embed")).toBeNull();
    expect(googleMapsEmbedUrl("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(googleMapsEmbedUrl("http://www.google.com/maps/embed?pb=1")).toBeNull();
  });

  it("refuses nothing, blanks and unparseable text", () => {
    expect(googleMapsEmbedUrl("")).toBeNull();
    expect(googleMapsEmbedUrl("   ")).toBeNull();
    expect(googleMapsEmbedUrl(null)).toBeNull();
    expect(googleMapsEmbedUrl(undefined)).toBeNull();
    expect(googleMapsEmbedUrl("not a url at all")).toBeNull();
  });
});

describe("officeMapUrl", () => {
  const address = "R5-UGF-13, M3M Cornerwalk, Sector 74, Gurgaon, Haryana 122004, India";

  it("prefers a valid pasted embed, which pins the exact unit", () => {
    expect(officeMapUrl(EMBED, address)).toBe(EMBED);
  });

  it("falls back to the address when nothing is set", () => {
    expect(officeMapUrl("", address)).toBe(addressMapUrl(address));
    expect(officeMapUrl(null, address)).toBe(addressMapUrl(address));
  });

  it("falls back to the address when the pasted value is rejected", () => {
    // A bad paste must degrade to an approximate pin, never to a blank panel
    // and never to the unvalidated string.
    const url = officeMapUrl("https://maps.app.goo.gl/AbCdEf123", address);
    expect(url).toBe(addressMapUrl(address));
    expect(url).not.toContain("goo.gl");
  });

  it("always returns a www.google.com URL, whatever it was given", () => {
    for (const input of ["javascript:alert(1)", "https://evil.test/x", "", null]) {
      expect(officeMapUrl(input, address).startsWith("https://www.google.com/maps")).toBe(true);
    }
  });

  it("encodes the address, so a comma or space cannot break the URL", () => {
    const url = addressMapUrl(address);
    expect(url).not.toContain(" ");
    expect(url).toContain("R5-UGF-13");
    expect(decodeURIComponent(url.split("q=")[1].split("&")[0])).toBe(address);
  });
});
