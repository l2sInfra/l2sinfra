import { describe, it, expect } from "vitest";
// Reaches into the edge function on purpose: this imports the module the
// deployed notifier actually runs, so the test cannot pass against a copy that
// has drifted from it.
import {
  toE164Digits,
  whatsappReplyLink,
} from "../../supabase/functions/send-lead-email/whatsapp";

describe("toE164Digits", () => {
  it("assumes India for a bare ten-digit mobile", () => {
    // The form asks for a country code; people type this instead.
    expect(toE164Digits("9818242500")).toBe("919818242500");
    expect(toE164Digits("98182 42500")).toBe("919818242500");
    expect(toE164Digits("98182-42500")).toBe("919818242500");
  });

  it("strips the domestic trunk prefix", () => {
    expect(toE164Digits("09818242500")).toBe("919818242500");
  });

  it("leaves a number that already carries its country code", () => {
    expect(toE164Digits("+91 98182 42500")).toBe("919818242500");
    expect(toE164Digits("919818242500")).toBe("919818242500");
    expect(toE164Digits("+44 7700 900000")).toBe("447700900000");
    expect(toE164Digits("+1 415 555 2671")).toBe("14155552671");
  });

  it("refuses anything too short or too long to be a number", () => {
    // A wrong number here opens a WhatsApp chat with a stranger, so the only
    // safe answer to an unreadable value is no link at all.
    expect(toE164Digits("12345")).toBeNull();
    expect(toE164Digits("1234567890123456")).toBeNull();
    expect(toE164Digits("")).toBeNull();
    expect(toE164Digits("not a phone")).toBeNull();
  });
});

describe("whatsappReplyLink", () => {
  it("builds a wa.me link with the lead's name in the opener", () => {
    const link = whatsappReplyLink("9818242500", "Asha Menon")!;
    expect(link.startsWith("https://wa.me/919818242500?text=")).toBe(true);
    expect(decodeURIComponent(link.split("text=")[1])).toBe(
      "Hi Asha Menon — thanks for your enquiry with L2S Infra.",
    );
  });

  it("drops the name from the opener when there isn't one", () => {
    const link = whatsappReplyLink("9818242500", "")!;
    expect(decodeURIComponent(link.split("text=")[1])).toBe(
      "Hi — thanks for your enquiry with L2S Infra.",
    );
  });

  it("percent-encodes a name that would otherwise break the URL", () => {
    // The name comes from a public form.
    const link = whatsappReplyLink("9818242500", "A&B #1 ?x")!;
    expect(link).not.toMatch(/[&?#]\w*=?\w*$/);
    expect(link.indexOf("&", link.indexOf("text="))).toBe(-1);
    expect(decodeURIComponent(link.split("text=")[1])).toContain("A&B #1 ?x");
  });

  it("returns null, not a broken link, when the number is unusable", () => {
    expect(whatsappReplyLink("12345", "Asha")).toBeNull();
  });
});
