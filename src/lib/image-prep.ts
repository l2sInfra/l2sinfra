/**
 * Prepares a chosen file for upload: checked, downscaled, re-encoded.
 *
 * A phone photograph is 3–8 MB and around 4000px wide. Dropped onto a property
 * page as its hero image that is a multi-second load on the 4G connection most
 * of these pages are read on, and the site has a performance budget it would
 * blow on its own. The images being replaced are Google Images thumbnails of
 * 26–42 KB, so the risk runs both ways: too small to look like anything, or so
 * large it hurts.
 *
 * Done in the browser before upload rather than on a server afterwards, because
 * there is no server in this stack to do it — the site is a static build plus
 * Supabase. Canvas is the tool available.
 */

/** Wide enough for a full-bleed hero on a 2x display, and no wider. */
export const MAX_WIDTH = 1920;

/** Rejected outright. The bucket enforces the same list server-side. */
export const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];

/** Before downscaling. A 30 MB RAW would otherwise be decoded into memory. */
export const MAX_INPUT_BYTES = 25 * 1024 * 1024;

export interface PreparedImage {
  blob: Blob;
  /** Extension matching blob.type, for the storage path. */
  extension: string;
  width: number;
  height: number;
}

/**
 * Why a file cannot be used, or null when it can.
 *
 * Separate from the preparation itself so the reason can be shown before any
 * work starts, and so it is testable without a canvas.
 */
export function rejectionReason(file: { type: string; size: number }): string | null {
  if (!ACCEPTED_TYPES.includes(file.type)) {
    return "That file isn't an image we can use. Please choose a JPEG, PNG, WebP or AVIF.";
  }
  if (file.size > MAX_INPUT_BYTES) {
    return "That image is very large. Please choose one under 25 MB.";
  }
  if (file.size === 0) {
    return "That file appears to be empty.";
  }
  return null;
}

/**
 * The size to draw at: never wider than MAX_WIDTH, never UPSCALED.
 *
 * Enlarging a small image makes a blurry big one and a bigger file, so an
 * image already within the limit is returned unchanged. Aspect ratio is held
 * to the rounded width so the result cannot drift by a pixel on one axis.
 */
export function targetSize(
  width: number,
  height: number,
): { width: number; height: number; scaled: boolean } {
  if (width <= MAX_WIDTH || width === 0) {
    return { width, height, scaled: false };
  }
  const w = MAX_WIDTH;
  const h = Math.max(1, Math.round((height * MAX_WIDTH) / width));
  return { width: w, height: h, scaled: true };
}

/** The extension to store a blob under, from its mime type. */
export function extensionFor(mimeType: string): string {
  switch (mimeType) {
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    case "image/avif":
      return "avif";
    default:
      return "jpg";
  }
}

/**
 * A storage path that cannot collide and cannot be guessed from the title.
 *
 * `folder/<random>.<ext>`. Deliberately not derived from the property title: a
 * title can change, contain characters a path cannot, or repeat between two
 * listings, and overwriting another listing's photograph is worse than an
 * unreadable filename.
 */
export function storagePath(folder: string, extension: string): string {
  const id =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${folder}/${id}.${extension}`;
}
