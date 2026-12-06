/**
 * Turns an office-address setting, or a pasted Google Maps embed URL, into a
 * URL that is safe to put in an iframe.
 *
 * The map used to be a hardcoded string, so it ignored the admin console's
 * Office Address entirely: changing the address moved the text on the page and
 * left the pin where it was. These two functions let one setting drive both.
 *
 * A pasted URL is an UNTRUSTED TRUST BOUNDARY, even though only an admin can
 * write it. This repo has already been burned by exactly that — from
 * PropertyDetail.tsx, on a video URL: "A validator that falls through to
 * trusting its input is worse than no validator: the previous version returned
 * the raw string, so `javascript:...` in video_url executed in our origin." So
 * this allows an explicit shape and returns null for everything else, rather
 * than sanitising and hoping.
 *
 * Two independent reasons the host must be www.google.com: the CSP frame-src
 * allowlist covers that host and not maps.google.com, and a "Send a link"
 * share URL (maps.app.goo.gl, /maps/place/...) refuses to be framed at all —
 * it renders a blank box. Only the "Embed a map" URL works.
 */

/**
 * A Google Maps embed URL, or null.
 *
 * Accepts the two forms that actually render in a frame:
 *
 *   https://www.google.com/maps/embed?pb=...        the Share → Embed a map URL
 *   https://www.google.com/maps?q=...&output=embed  a query, geocoded by Google
 *
 * Anything else — another host, another path, a bare share link, a
 * javascript: URI, an unparseable string — returns null so the caller can fall
 * back to the address.
 */
export function googleMapsEmbedUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const value = raw.trim();
  if (!value) return null;

  // Someone pasting from Google's dialog gets a whole <iframe …> tag. Take the
  // src rather than making them edit the markup by hand.
  const fromIframe = value.match(/<iframe[^>]*\ssrc=["']([^"']+)["']/i);
  const candidate = fromIframe ? fromIframe[1] : value;

  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return null;
  }

  // Protocol and host are checked against the parsed URL, not the raw string,
  // so "https://www.google.com.evil.test/maps/embed" cannot pass on a prefix.
  if (url.protocol !== "https:") return null;
  if (url.hostname !== "www.google.com") return null;

  if (url.pathname === "/maps/embed") {
    return url.toString();
  }
  if (url.pathname === "/maps" && url.searchParams.get("output") === "embed") {
    return url.toString();
  }
  return null;
}

/** A map of the given address, geocoded by Google. */
export function addressMapUrl(address: string): string {
  return `https://www.google.com/maps?q=${encodeURIComponent(address)}&output=embed`;
}

/**
 * What the Contact section should frame: the pasted embed when it is one, and
 * otherwise a map of the office address. Never null — a blank panel is worse
 * than an approximate pin.
 */
export function officeMapUrl(
  mapEmbed: string | null | undefined,
  address: string,
): string {
  return googleMapsEmbedUrl(mapEmbed) ?? addressMapUrl(address);
}
