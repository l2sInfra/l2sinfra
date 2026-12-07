import { describe, it, expect } from "vitest";
import {
  MAX_WIDTH,
  MAX_INPUT_BYTES,
  rejectionReason,
  targetSize,
  extensionFor,
  storagePath,
} from "./image-prep";

/**
 * The downscale maths and the guards, which are where silent damage lives: an
 * upscaled thumbnail looks worse than the original, a path collision
 * overwrites another listing's photograph, and a 25 MB file accepted by the
 * browser is a page nobody waits for.
 */

describe("rejectionReason", () => {
  it("accepts the four types the bucket allows", () => {
    for (const type of ["image/jpeg", "image/png", "image/webp", "image/avif"]) {
      expect(rejectionReason({ type, size: 500_000 }), type).toBeNull();
    }
  });

  it("refuses what is not one of those, in plain words", () => {
    // The bucket enforces the same list, so this is the message, not the gate.
    for (const type of ["image/gif", "image/svg+xml", "application/pdf", "text/html", ""]) {
      const reason = rejectionReason({ type, size: 500_000 });
      expect(reason, type).not.toBeNull();
      expect(reason!).toMatch(/JPEG, PNG, WebP or AVIF/);
      // No mime types, no status codes, no blame.
      expect(reason!).not.toContain(type || "''");
    }
  });

  it("refuses an SVG specifically — it is a script vector, not a photo", () => {
    expect(rejectionReason({ type: "image/svg+xml", size: 1000 })).not.toBeNull();
  });

  it("refuses something too large to decode", () => {
    expect(rejectionReason({ type: "image/jpeg", size: MAX_INPUT_BYTES + 1 })).toMatch(/under 25 MB/);
    expect(rejectionReason({ type: "image/jpeg", size: MAX_INPUT_BYTES })).toBeNull();
  });

  it("refuses an empty file", () => {
    expect(rejectionReason({ type: "image/jpeg", size: 0 })).toMatch(/empty/);
  });
});

describe("targetSize", () => {
  it("shrinks a phone photograph to the cap, keeping its shape", () => {
    // A 12MP 4:3 photo.
    const r = targetSize(4032, 3024);
    expect(r.width).toBe(MAX_WIDTH);
    expect(r.height).toBe(1440);
    expect(r.scaled).toBe(true);
    // Aspect ratio preserved.
    expect(Math.abs(r.width / r.height - 4032 / 3024)).toBeLessThan(0.01);
  });

  it("NEVER upscales — a thumbnail must not be blown up", () => {
    // This is what is being replaced: gstatic thumbnails, ~300px wide.
    const r = targetSize(300, 200);
    expect(r).toEqual({ width: 300, height: 200, scaled: false });
    const exact = targetSize(MAX_WIDTH, 1080);
    expect(exact.scaled).toBe(false);
    expect(exact.width).toBe(MAX_WIDTH);
  });

  it("scales a portrait image by its width too", () => {
    const r = targetSize(3000, 4000);
    expect(r.width).toBe(MAX_WIDTH);
    expect(r.height).toBe(2560);
  });

  it("never produces a zero height, however extreme the ratio", () => {
    // A panorama: 20000x50 would round to 4.8px, and 0 would make an unusable
    // canvas that throws rather than failing visibly.
    const r = targetSize(20000, 50);
    expect(r.height).toBeGreaterThanOrEqual(1);
  });

  it("passes a zero width through rather than dividing by it", () => {
    expect(targetSize(0, 0).scaled).toBe(false);
  });
});

describe("extensionFor", () => {
  it("matches the extension to the encoded type", () => {
    expect(extensionFor("image/png")).toBe("png");
    expect(extensionFor("image/webp")).toBe("webp");
    expect(extensionFor("image/avif")).toBe("avif");
    expect(extensionFor("image/jpeg")).toBe("jpg");
  });

  it("falls back to jpg for anything unexpected", () => {
    // Canvas re-encodes to JPEG when asked for a type it cannot produce, so
    // jpg is the honest default rather than an invented extension.
    expect(extensionFor("image/tiff")).toBe("jpg");
    expect(extensionFor("")).toBe("jpg");
  });
});

describe("storagePath", () => {
  it("puts the file in the folder it was given", () => {
    expect(storagePath("properties", "jpg")).toMatch(/^properties\/[\w-]+\.jpg$/);
    expect(storagePath("insights", "webp")).toMatch(/^insights\/[\w-]+\.webp$/);
  });

  it("never returns the same path twice", () => {
    // A collision overwrites another listing's photograph.
    const paths = new Set(Array.from({ length: 500 }, () => storagePath("properties", "jpg")));
    expect(paths.size).toBe(500);
  });

  it("is not derived from the title, so a rename cannot orphan it", () => {
    const a = storagePath("properties", "jpg");
    const b = storagePath("properties", "jpg");
    expect(a).not.toBe(b);
    expect(a).not.toMatch(/arbour|signature|m3m/i);
  });
});
