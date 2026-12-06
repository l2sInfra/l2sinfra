/**
 * Turns a YouTube or Vimeo URL into an embed, or nothing.
 *
 * Returns null rather than falling back to the input — the same shape as the
 * property-page parser, and the reason the sanitiser can keep a strict iframe
 * allowlist: only URLs this function recognises ever become an embed, and
 * src/lib/sanitize.ts independently re-checks the host on the way out.
 */
export function parseVideo(url: string): { src: string; title: string } | null {
  const yt = url.match(/(?:youtu\.be\/|[?&]v=|youtube\.com\/embed\/)([A-Za-z0-9_-]{11})/);
  if (yt) return { src: `https://www.youtube.com/embed/${yt[1]}`, title: "YouTube video" };

  const vm = url.match(/vimeo\.com\/(?:video\/)?(\d{6,12})/);
  if (vm) return { src: `https://player.vimeo.com/video/${vm[1]}`, title: "Vimeo video" };

  return null;
}
