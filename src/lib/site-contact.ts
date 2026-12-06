import { useEffect, useState } from "react";

/**
 * Single source of truth for L2S Infra's public contact details.
 *
 * Every public surface (footer, contact section, WhatsApp button, property
 * pages, policy pages) imports from here. To change the number, edit it ONCE
 * below — do not hardcode it in a component again.
 *
 * Keep in sync with the JSON-LD `telephone` in index.html, which is static
 * markup and cannot import this module.
 */

/** Digits only, with country code, no `+` — the format wa.me expects. */
export const WHATSAPP_NUMBER = "919818242500";

/** E.164, for `tel:` links. */
export const PHONE_E164 = "+919818242500";

/** How the number is shown to a reader. */
export const PHONE_DISPLAY = "+91-9818242500";

export const CONTACT_EMAIL = "connect@l2sinfra.com";

/**
 * HARERA Gurugram agent registration, from the certificate dated 12-Dec-2022.
 *
 * Two things worth knowing before changing how this is displayed:
 *
 *  - The registration is granted to Deepak Yadav as an INDIVIDUAL agent, not
 *    to L2S Infrastructure Pvt Ltd. The copy says "registered agent" rather
 *    than implying the company holds it, because it doesn't.
 *  - Registration is valid five years from the date of issue, so it lapses on
 *    12 Dec 2027 unless renewed. Displaying a lapsed number is worse than
 *    displaying none.
 */
export const HARERA_REG_NO = "RC/HARERA/GGM/1946/1541/2022/314";
export const HARERA_VALID_UNTIL = "2027-12-12";
export const DEALER_LICENCE_NO = "2682/COLLECTOR/G/PD/2016";

/**
 * Must match the Google Business Profile character for character. Local pack
 * ranking depends on NAP consistency between the site, GBP and third-party
 * citations, so a near-match is a failed match.
 */
export const OFFICE_ADDRESS =
  "R5-UGF-13, M3M Cornerwalk, Sector 74, Gurgaon, Haryana 122004, India";

export const BUSINESS_HOURS = "Mon – Sat: 10:00 AM – 7:00 PM";

/**
 * A Google Maps "Embed a map" URL for the office.
 *
 * This is the founder-supplied embed from Google Maps → Share → Embed a map,
 * so it pins the surveyed location of M3M Corner Walk (place id
 * 0x390d3d9c8f0c9fd9, 28.4015/77.0052) rather than leaving Google to geocode
 * the address string and land the pin approximately.
 *
 * Committed as the default rather than left blank so the map is right on
 * deploy with no admin step. The `office_map_embed` setting still overrides
 * it, and an unset or rejected setting falls back here — see `officeMapUrl`
 * in ./map-embed, which is also what validates it.
 *
 * The pb string ends `!2sae` — generated in a UAE locale, which biases only
 * the map's own labelling, not the location. Left exactly as supplied: the pb
 * payload is a packed structure and hand-editing a working one to gain
 * India-localised labels is not worth the risk of breaking it.
 */
export const OFFICE_MAP_EMBED =
  "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3509.587220904037!2d77.00516787549226!3d28.401532875791805!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x390d3d9c8f0c9fd9%3A0xb25c025ed7422001!2sM3M%20Corner%20Walk!5e0!3m2!1sen!2sae!4v1796564088613!5m2!1sen!2sae";

/** Build a wa.me link, optionally with a prefilled message. */
export function whatsappLink(message?: string, number: string = WHATSAPP_NUMBER): string {
  const base = `https://wa.me/${number}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

/**
 * Live contact details, overridden from the admin console.
 *
 * The Settings panel writes these to `site_settings`, but nothing public ever
 * read that table — so changing the WhatsApp number there reported success and
 * changed nothing on the site, permanently. The constants above are the
 * fallback, so first paint is correct and a failed or slow read degrades to the
 * committed values rather than to blanks.
 */
export interface SiteContact {
  whatsapp: string;
  phoneDisplay: string;
  phoneE164: string;
  email: string;
  address: string;
  hours: string;
  /** Validated at the point of use, not here. May be anything, or empty. */
  mapEmbed: string;
}

const DEFAULTS: SiteContact = {
  whatsapp: WHATSAPP_NUMBER,
  phoneDisplay: PHONE_DISPLAY,
  phoneE164: PHONE_E164,
  email: CONTACT_EMAIL,
  address: OFFICE_ADDRESS,
  hours: BUSINESS_HOURS,
  mapEmbed: OFFICE_MAP_EMBED,
};

/** One in-flight request shared by every consumer, cached for the session. */
let cached: Promise<SiteContact> | null = null;

function loadSiteContact(): Promise<SiteContact> {
  if (cached) return cached;
  cached = import("./supabase")
    .then(({ supabase }) =>
      supabase.from("site_settings").select("key, value"),
    )
    .then(({ data, error }) => {
      if (error || !data) return DEFAULTS;
      const map = Object.fromEntries(
        (data as { key: string; value: string }[]).map((r) => [r.key, r.value]),
      );
      const display = map.contact_phone?.trim() || DEFAULTS.phoneDisplay;
      return {
        whatsapp: map.whatsapp_number?.trim() || DEFAULTS.whatsapp,
        phoneDisplay: display,
        // tel: needs E.164 — derive it so the two can't drift apart.
        phoneE164: `+${display.replace(/[^0-9]/g, "")}`,
        email: map.contact_email?.trim() || DEFAULTS.email,
        address: map.office_address?.trim() || DEFAULTS.address,
        hours: map.business_hours?.trim() || DEFAULTS.hours,
        mapEmbed: map.office_map_embed?.trim() || DEFAULTS.mapEmbed,
      };
    })
    .catch(() => DEFAULTS);
  return cached;
}

export function useSiteContact(): SiteContact {
  const [contact, setContact] = useState<SiteContact>(DEFAULTS);

  useEffect(() => {
    let cancelled = false;
    loadSiteContact().then((c) => {
      if (!cancelled) setContact(c);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return contact;
}
