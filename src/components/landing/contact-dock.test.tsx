import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ContactDock } from "./ContactDock";

/**
 * The dock is the answer to "how do I reach a person", so what is asserted here
 * is that the actions carry READABLE NAMES and real link targets — not that it
 * renders. Its predecessor rendered perfectly well: a green disc with an icon,
 * no text, which asked the visitor to already know what it did.
 */

vi.mock("@/lib/supabase", () => ({
  supabase: { from: () => ({ select: () => Promise.resolve({ data: [], error: null }) }) },
}));

function mount() {
  return render(
    <MemoryRouter>
      <ContactDock />
    </MemoryRouter>,
  );
}

describe("the actions are named in words", () => {
  it("offers Call us and WhatsApp as readable text, not bare icons", () => {
    mount();
    // getByText, not getByLabelText: an aria-label alone would satisfy a
    // screen reader and still leave a sighted visitor guessing.
    expect(screen.getByText("Call us")).toBeInTheDocument();
    expect(screen.getByText("WhatsApp")).toBeInTheDocument();
    expect(screen.getByText("Chat with us")).toBeInTheDocument();
  });

  it("gives every icon aria-hidden, so the name is announced once", () => {
    const { container } = mount();
    for (const svg of container.querySelectorAll("svg")) {
      expect(svg.getAttribute("aria-hidden")).toBe("true");
    }
  });
});

describe("the links actually go somewhere", () => {
  it("dials the office number", () => {
    mount();
    const call = screen.getByText("Call us").closest("a")!;
    expect(call.getAttribute("href")).toBe("tel:+919818242500");
  });

  it("opens WhatsApp with the office number and an opener", () => {
    mount();
    for (const label of ["WhatsApp", "Chat with us"]) {
      const href = screen.getByText(label).closest("a")!.getAttribute("href")!;
      expect(href.startsWith("https://wa.me/919818242500?text=")).toBe(true);
      expect(decodeURIComponent(href.split("text=")[1])).toContain("l2sinfra.com");
    }
  });

  it("opens external links safely", () => {
    mount();
    for (const label of ["WhatsApp", "Chat with us"]) {
      const a = screen.getByText(label).closest("a")!;
      expect(a.getAttribute("target")).toBe("_blank");
      expect(a.getAttribute("rel")).toContain("noopener");
    }
  });
});

describe("it does not cover the end of the page", () => {
  it("reserves height in normal flow for the fixed bar", () => {
    // Without this the bar sits on top of the enquiry form's submit button and
    // the footer links on a narrow viewport.
    const { container } = mount();
    const spacer = container.querySelector('[aria-hidden="true"].h-\\[4\\.5rem\\]');
    expect(spacer).not.toBeNull();
    expect(spacer!.className).toContain("sm:hidden");
  });

  it("pads for the iPhone home indicator", () => {
    // As a class, not an inline style: React hands an inline `env()` to the
    // CSSOM, which drops it as an invalid value, so the padding silently
    // vanished. A utility class compiles to a real stylesheet rule.
    const { container } = mount();
    const bar = container.querySelector("nav")!;
    expect(bar.className).toContain("pb-[env(safe-area-inset-bottom,0px)]");
    expect(bar.getAttribute("style")).toBeNull();
  });

  it("stays below the navbar so an open mobile menu wins", () => {
    // The navbar is z-50. A dock at z-50 would fight it.
    const { container } = mount();
    for (const el of container.querySelectorAll("nav, a.fixed")) {
      if (el.className.includes("fixed")) {
        expect(el.className).toContain("z-40");
        expect(el.className).not.toContain("z-50");
      }
    }
  });
});

describe("the two viewports get different shapes", () => {
  it("shows the bar only on narrow and the pill only on wide", () => {
    const { container } = mount();
    expect(container.querySelector("nav")!.className).toContain("sm:hidden");
    const pill = screen.getByText("Chat with us").closest("a")!;
    expect(pill.className).toContain("hidden");
    expect(pill.className).toContain("sm:flex");
  });

  it("names the bar for assistive tech", () => {
    mount();
    expect(screen.getByRole("navigation", { name: "Contact L2S Infra" })).toBeInTheDocument();
  });
});
