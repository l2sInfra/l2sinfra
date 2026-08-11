import { describe, it, expect } from "vitest";
import { sanitizeHtml } from "./sanitize";

/**
 * What the TipTap editor actually emits for a post containing a table, a
 * video and an image, run through the sanitiser that renders it on the site.
 * This is the path an author's work takes: editor -> blog_posts.content ->
 * sanitizeHtml -> article body.
 */
const EDITOR_OUTPUT = `
<h2>Gurgaon corridor pricing, 2026</h2>
<p>Rates below are <strong>transacted</strong>, not asking.</p>
<table>
  <tbody>
    <tr><th colspan="2">Golf Course Road</th><th>Dwarka Expressway</th></tr>
    <tr><td rowspan="2">3 BHK</td><td>₹22,000/sqft</td><td>₹11,500/sqft</td></tr>
    <tr><td>₹24,500/sqft</td><td>₹12,200/sqft</td></tr>
  </tbody>
</table>
<figure class="video"><iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ" title="YouTube video" allowfullscreen></iframe></figure>
<img src="https://images.example.com/tower.jpg" alt="Tower on Golf Course Road">
<ul><li>One</li><li>Two</li></ul>
<blockquote>An unoccupied tower is a rental yield of nothing.</blockquote>
<p><a href="https://www.l2sinfra.com/sell">Sell with us</a></p>
`;

describe("blog content round trip", () => {
  const out = sanitizeHtml(EDITOR_OUTPUT);

  it("keeps the table, its header and its merged cells", () => {
    expect(out).toContain("<table");
    expect(out).toContain("<th");
    expect(out).toContain('colspan="2"');
    expect(out).toContain('rowspan="2"');
    expect(out).toContain("₹22,000/sqft");
  });

  it("keeps the video embed and its figure wrapper", () => {
    expect(out).toContain("<iframe");
    expect(out).toContain("youtube.com/embed/dQw4w9WgXcQ");
    expect(out).toContain('class="video"');
    expect(out).toContain("allowfullscreen");
  });

  it("keeps the image and its alt text", () => {
    expect(out).toContain("tower.jpg");
    expect(out).toContain('alt="Tower on Golf Course Road"');
  });

  it("keeps ordinary prose, lists, quotes and links", () => {
    expect(out).toContain("<h2");
    expect(out).toContain("<strong");
    expect(out).toContain("<li");
    expect(out).toContain("<blockquote");
    expect(out).toContain('href="https://www.l2sinfra.com/sell"');
  });

  it("survives being sanitised twice, as a re-edit and re-save would", () => {
    expect(sanitizeHtml(out)).toBe(out);
  });

  it("does not grow unboundedly — content is stored in one text column", () => {
    expect(out.length).toBeLessThan(EDITOR_OUTPUT.length * 1.5);
  });
});
