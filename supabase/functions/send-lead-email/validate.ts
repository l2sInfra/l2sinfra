/**
 * The shape of an enquiry notification request, and the check that it is one.
 *
 * Dependency-free on purpose, and separate from index.ts, so the app's vitest
 * suite can import the module the deployed function actually runs. This lived
 * inside the Deno handler, where nothing could reach it — which is how two
 * defects survived here unnoticed:
 *
 *  - the email regex ran unconditionally, so a blank email failed validation
 *    and the notification was silently dropped. The lead was already saved and
 *    the browser treats the call as fire-and-forget, so the visitor saw
 *    "thank you" and the office was never told. That had been true for sellers
 *    since migration 0007.
 *  - property_interest was capped at 100 while the leads row-level policy
 *    allows 120, so a listing with a long title dropped the notification the
 *    same way.
 *
 * Both are fixed below. The point of this file is that the next one cannot hide.
 */

export interface Field {
  key: string;
  label: string;
  required: boolean;
  max: number;
}

export const FIELDS: Field[] = [
  { key: "full_name", label: "Name", required: true, max: 100 },
  // Optional since migration 0007 (sellers) and 0011 (buyers). It was
  // `required: true` here long after the forms stopped demanding it — see
  // the note on the email regex below.
  { key: "email", label: "Email", required: false, max: 255 },
  { key: "phone", label: "Phone", required: true, max: 20 },
  // 120, not 100: the leads row-level policy caps this at 120, so a 100 here
  // silently dropped the notification for any listing with a long title.
  { key: "property_interest", label: "Property Interest", required: true, max: 120 },
  // A seller has no budget, and since 0011 neither need a buyer.
  { key: "budget_range", label: "Budget", required: false, max: 50 },
  { key: "preferred_location", label: "Preferred Location", required: false, max: 100 },
  { key: "message", label: "Message", required: false, max: 1000 },
];

export function validate(body: Record<string, unknown>): { ok: true; values: Record<string, string> } | { ok: false } {
  const values: Record<string, string> = {};
  for (const f of FIELDS) {
    const raw = body[f.key];
    if (raw !== undefined && typeof raw !== "string") return { ok: false };
    const value = (raw as string | undefined)?.trim() ?? "";
    if (f.required && value.length === 0) return { ok: false };
    if (value.length > f.max) return { ok: false };
    values[f.key] = value;
  }
  // Only when one was given. This used to run unconditionally, so a blank
  // email — which the forms send as "" and which both row-level policies
  // permit — failed validation, returned 400, and sent nothing. The lead was
  // already saved and the submission is fire-and-forget, so the visitor saw
  // "thank you" and the office was never told. An address, WHEN GIVEN, must
  // still look like one.
  if (values.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(values.email)) {
    return { ok: false };
  }
  return { ok: true, values };
}
