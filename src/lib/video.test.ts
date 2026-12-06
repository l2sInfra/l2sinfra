import { describe, it, expect } from "vitest";
import { parseVideo } from "./video";

describe("parseVideo", () => {
  it("accepts the YouTube URL shapes people actually paste", () => {
    for (const u of [
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      "https://youtu.be/dQw4w9WgXcQ",
      "https://www.youtube.com/embed/dQw4w9WgXcQ",
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s",
    ]) {
      expect(parseVideo(u)?.src, u).toBe("https://www.youtube.com/embed/dQw4w9WgXcQ");
    }
  });

  it("accepts Vimeo", () => {
    expect(parseVideo("https://vimeo.com/123456789")?.src)
      .toBe("https://player.vimeo.com/video/123456789");
  });

  it("returns null for anything else, rather than passing it through", () => {
    for (const u of [
      "https://evil.example.com/x",
      "javascript:alert(1)",
      "https://dailymotion.com/video/x",
      "not a url",
      "",
    ]) {
      expect(parseVideo(u), u).toBeNull();
    }
  });
});
