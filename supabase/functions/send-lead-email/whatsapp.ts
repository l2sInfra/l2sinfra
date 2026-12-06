/**
 * Builds a wa.me link so the office can reply to a lead on WhatsApp in one tap.
 *
 * Dependency-free on purpose: this module is imported by the Deno edge function
 * AND by the app's vitest suite, so the logic that decides a phone number is
 * tested rather than merely written. It must not import anything.
 */

/**
 * A lead's number in E.164 digits, or null when we cannot be confident.
 *
 * The form asks for a country code and most people ignore it, so a bare
 * ten-digit number is assumed Indian — this is an India-only practice covering
 * Gurgaon and Delhi. Everything else must already carry its country code.
 *
 * Returning null rather than guessing matters: a wrong number here is not a
 * dead link, it is a WhatsApp conversation opened with a stranger. The caller
 * shows the number as typed alongside the link, so a bad parse is visible.
 */
export function toE164Digits(raw: string): string | null {
  const digits = String(raw ?? "").replace(/\D/g, "");

  // 0 98182 42500 — the domestic trunk prefix, habitually included.
  if (digits.length === 11 && digits.startsWith("0")) {
    return `91${digits.slice(1)}`;
  }
  // 9818242500 — a bare Indian mobile.
  if (digits.length === 10) {
    return `91${digits}`;
  }
  // 919818242500, +44 7700 900000 — already carries a country code.
  if (digits.length >= 11 && digits.length <= 15) {
    return digits;
  }
  // Too short or too long to be a phone number at all.
  return null;
}

/**
 * A wa.me URL with a short opener, or null when the number is unusable.
 *
 * The name is attacker-supplied — it arrives from a public form — so it is
 * percent-encoded here. The caller must still HTML-escape the result before
 * putting it in an href.
 */
export function whatsappReplyLink(rawPhone: string, name: string): string | null {
  const e164 = toE164Digits(rawPhone);
  if (!e164) return null;
  const who = String(name ?? "").trim();
  const opener = who
    ? `Hi ${who} — thanks for your enquiry with L2S Infra.`
    : "Hi — thanks for your enquiry with L2S Infra.";
  return `https://wa.me/${e164}?text=${encodeURIComponent(opener)}`;
}
