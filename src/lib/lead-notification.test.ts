import { describe, it, expect } from "vitest";
// The module the deployed edge function imports, not a copy of it.
import {
  FIELDS,
  validate,
} from "../../supabase/functions/send-lead-email/validate";

/**
 * The notification validator.
 *
 * This is the gate that decides whether the office hears about an enquiry at
 * all. It rejected every submission without an email address — a lead was
 * saved, the visitor was thanked, and nobody was told. The browser fires the
 * call and ignores the result, so there was no symptom to notice.
 *
 * These tests exist because that bug was invisible from the app, and the
 * extraction that made them possible is the actual fix.
 */

/** A submission the form would send for a buyer who filled in everything. */
function full(over: Record<string, unknown> = {}) {
  return {
    full_name: "Asha Menon",
    email: "asha@example.com",
    phone: "919812345678",
    property_interest: "Luxury Residential",
    budget_range: "₹5 – 10 Cr",
    preferred_location: "Delhi",
    message: "Looking for a 4 BHK.",
    ...over,
  };
}

describe("the three fields that are genuinely required", () => {
  it("accepts a complete submission", () => {
    expect(validate(full()).ok).toBe(true);
  });

  it("still demands a name, a phone and an interest", () => {
    for (const key of ["full_name", "phone", "property_interest"]) {
      expect(validate(full({ [key]: "" })).ok, `${key} should be required`).toBe(false);
    }
  });
});

describe("a submission with no email — the silent-failure case", () => {
  it("is accepted, so the office is actually told", () => {
    expect(validate(full({ email: "" })).ok).toBe(true);
  });

  it("is accepted when the key is absent entirely", () => {
    const { email: _omitted, ...withoutEmail } = full();
    expect(validate(withoutEmail).ok).toBe(true);
  });

  it("still rejects an email that is present but malformed", () => {
    // Optional is not unvalidated.
    for (const bad of ["not-an-email", "a@b", "@example.com", "a b@example.com"]) {
      expect(validate(full({ email: bad })).ok, `${bad} should be rejected`).toBe(false);
    }
  });

  it("rejects the stand-in string the form used to send", () => {
    // "Not provided" is what silently cancelled the notification. The form now
    // sends "", but if it regresses this must fail loudly rather than quietly.
    expect(validate(full({ email: "Not provided" })).ok).toBe(false);
  });
});

describe("a seller submission", () => {
  it("is accepted with no budget, which a seller does not have", () => {
    expect(validate(full({ budget_range: "", email: "" })).ok).toBe(true);
  });
});

describe("length caps agree with the database", () => {
  it("accepts a 120-character interest, the row-level policy's limit", () => {
    // Capped at 100 here while the policy allowed 120, so a listing with a
    // long title dropped the notification.
    const field = FIELDS.find((f) => f.key === "property_interest")!;
    expect(field.max).toBe(120);
    expect(validate(full({ property_interest: "A".repeat(120) })).ok).toBe(true);
  });

  it("rejects an interest beyond what the database would store", () => {
    expect(validate(full({ property_interest: "A".repeat(121) })).ok).toBe(false);
  });

  it("rejects an oversized name or message rather than paying to send it", () => {
    expect(validate(full({ full_name: "A".repeat(101) })).ok).toBe(false);
    expect(validate(full({ message: "A".repeat(1001) })).ok).toBe(false);
  });
});

describe("non-string input", () => {
  it("is refused rather than coerced", () => {
    expect(validate(full({ full_name: 42 })).ok).toBe(false);
    expect(validate(full({ message: { nested: true } })).ok).toBe(false);
    expect(validate(full({ email: ["a@b.com"] })).ok).toBe(false);
  });
});
