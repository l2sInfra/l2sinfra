import { describe, it, expect } from "vitest";
import { sanitizeHtml } from "./sanitize";

/**
 * Allowing iframes so articles can carry video widens the attack surface of
 * stored HTML. These assert that the widening is exactly as narrow as intended:
 * two video hosts, nothing else.
 */
describe("sanitizeHtml", () => {
  describe("video embeds", () => {
    it("keeps a YouTube embed", () => {
      const out = sanitizeHtml('<iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ"></iframe>');
      expect(out).toContain("<iframe");
      expect(out).toContain("youtube.com/embed/dQw4w9WgXcQ");
    });

    it("keeps a Vimeo embed", () => {
      expect(sanitizeHtml('<iframe src="https://player.vimeo.com/video/123456789"></iframe>'))
        .toContain("player.vimeo.com/video/123456789");
    });

    it("removes an iframe from any other host", () => {
      for (const src of [
        "https://evil.example.com/x",
        "https://youtube.com.evil.com/embed/x",     // lookalike host
        "http://www.youtube.com/embed/x",           // not https
        "https://www.youtube.com/watch?v=x",        // not the embed path
        "javascript:alert(1)",
        "/relative/path",
      ]) {
        expect(sanitizeHtml(`<iframe src="${src}"></iframe>`), src).not.toContain("<iframe");
      }
    });

    it("removes an iframe with no src at all", () => {
      expect(sanitizeHtml("<iframe></iframe>")).not.toContain("<iframe");
    });
  });

  describe("tables", () => {
    it("keeps table structure and merged-cell spans", () => {
      const out = sanitizeHtml(
        '<table><thead><tr><th colspan="2">Corridor</th></tr></thead>' +
        '<tbody><tr><td rowspan="2">A</td><td>B</td></tr></tbody></table>',
      );
      expect(out).toContain("<table");
      expect(out).toContain("<th");
      expect(out).toContain('colspan="2"');
      expect(out).toContain('rowspan="2"');
    });
  });

  describe("the guarantees that must not regress", () => {
    it("strips script tags", () => {
      expect(sanitizeHtml('<p>hi</p><script>alert(1)</script>')).not.toContain("script");
    });

    it("strips inline event handlers", () => {
      const out = sanitizeHtml('<img src="https://x.test/a.jpg" onerror="alert(1)">');
      expect(out).not.toContain("onerror");
    });

    it("strips javascript: hrefs", () => {
      expect(sanitizeHtml('<a href="javascript:alert(1)">x</a>')).not.toContain("javascript:");
    });

    it("demotes nothing but removes h1, which belongs to the page", () => {
      expect(sanitizeHtml("<h1>Title</h1><h2>Sub</h2>")).not.toContain("<h1");
    });

    it("strips object and embed", () => {
      const out = sanitizeHtml('<object data="x"></object><embed src="y">');
      expect(out).not.toContain("<object");
      expect(out).not.toContain("<embed");
    });
  });
});
