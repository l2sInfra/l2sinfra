/**
 * L2S Infra's profiles elsewhere on the internet.
 *
 * One list, read by two places that must not disagree: the footer renders them
 * as real links, and the organisation's `sameAs` in index.html declares them to
 * a crawler. `sameAs` is how a search engine reconciles "the site at
 * l2sinfra.com" with "the business with these profiles and this Google
 * Business Profile" — it was an empty array, so nothing tied them together.
 *
 * URLs here are CANONICAL, with share and tracking parameters stripped. The
 * links as supplied carried them — Instagram's `?knvt=…&utm_source=qr` from a
 * QR code, YouTube's `?si=…` from a share sheet. Those identify the share, not
 * the profile, and they do not belong in structured data.
 *
 * Deliberately NOT listed: the https://share.google/… link, which redirects to
 * a Google searchviewer URL carrying its own `utm_source` and share id. It
 * resolves to the Google Knowledge Graph entity /g/11ty79_xby — the Business
 * Profile — but there is no stable public URL for that entity to cite, and a
 * share link is not one. The site-to-GBP connection is made by the profile
 * linking back to the site and by the address matching it exactly, which is
 * why OFFICE_ADDRESS is kept character-for-character identical to the GBP.
 *
 * `index.html` is static markup and cannot import this module, so its sameAs
 * array is checked against this list by a test rather than generated from it.
 */
export interface SocialProfile {
  /** Shown to a reader, and used as the accessible name of the link. */
  name: string;
  url: string;
}

export const SOCIAL_PROFILES: SocialProfile[] = [
  { name: "Instagram", url: "https://www.instagram.com/l2sinfra/" },
  { name: "YouTube", url: "https://www.youtube.com/@l2sinfra" },
  { name: "LinkedIn", url: "https://www.linkedin.com/company/l2s-infra/" },
];
