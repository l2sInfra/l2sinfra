import { useRef, useState } from "react";
import { Upload, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import {
  MAX_WIDTH,
  extensionFor,
  rejectionReason,
  storagePath,
  targetSize,
} from "@/lib/image-prep";

/**
 * Upload an image we own, instead of pointing at one we don't.
 *
 * Every property image on the site was hotlinked — 72 of 88 from
 * encrypted-tbn0.gstatic.com, which are Google Image SEARCH thumbnails rather
 * than hosted files, and the rest from builders' and competitors' servers. One
 * had already 404'd and broken its listing page. See migration 0012.
 *
 * The URL field stays alongside this deliberately. Replacing it would leave
 * every existing listing broken until re-photographed, and there is the
 * occasional legitimate external image. This adds the better option rather
 * than removing the working one.
 *
 * Uploads are admin-only, enforced in the bucket's RLS policies against the
 * same public.is_admin() that guards every table — not by this component being
 * hard to reach.
 */

/** Re-encode through a canvas, capped at MAX_WIDTH. */
async function downscale(file: File): Promise<{ blob: Blob; type: string }> {
  const bitmap = await createImageBitmap(file);
  const { width, height, scaled } = targetSize(bitmap.width, bitmap.height);

  // Already small enough: store the original bytes rather than re-encoding,
  // which would lose quality for no saving.
  if (!scaled) {
    bitmap.close?.();
    return { blob: file, type: file.type };
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close?.();
    return { blob: file, type: file.type };
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();

  // PNG screenshots of floor plans keep their lossless encoding; photographs
  // become JPEG, which is far smaller for the same apparent quality.
  const type = file.type === "image/png" ? "image/png" : "image/jpeg";
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, type, 0.85),
  );
  return blob ? { blob, type } : { blob: file, type: file.type };
}

export interface ImageUploadProps {
  /** Current value of the field this writes to. */
  value: string;
  /** Called with the public URL once the upload succeeds. */
  onUploaded: (url: string) => void;
  /** Bucket folder: "properties" or "insights". */
  folder: string;
}

export function ImageUpload({ value, onUploaded, folder }: ImageUploadProps) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handle = async (file: File | undefined) => {
    if (!file) return;
    setError(null);

    const reason = rejectionReason(file);
    if (reason) {
      setError(reason);
      return;
    }

    setBusy(true);
    try {
      const { blob, type } = await downscale(file);
      const path = storagePath(folder, extensionFor(type));

      const { error: uploadError } = await supabase.storage
        .from("media")
        .upload(path, blob, { contentType: type, upsert: false });

      if (uploadError) {
        // Never show the raw provider message: it carries bucket names and
        // policy detail, and says nothing a person can act on.
        console.error("Image upload failed:", uploadError);
        setError("We couldn't upload that just now. Please try again.");
        return;
      }

      const { data } = supabase.storage.from("media").getPublicUrl(path);
      if (!data?.publicUrl) {
        setError("The image uploaded but we couldn't read its address. Please try again.");
        return;
      }
      onUploaded(data.publicUrl);
    } catch (err) {
      // createImageBitmap throws on a file that is not decodable despite its
      // mime type — a renamed or truncated file.
      console.error("Image preparation failed:", err);
      setError("We couldn't read that image. Please try a different file.");
    } finally {
      setBusy(false);
      // Clear the input so choosing the SAME file again still fires a change.
      if (input.current) input.current.value = "";
    }
  };

  const hosted = value.includes("/storage/v1/object/public/media/");

  return (
    <div className="mt-2">
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        className="sr-only"
        onChange={(e) => handle(e.target.files?.[0])}
        aria-hidden="true"
        tabIndex={-1}
      />

      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2.5 rounded-lg text-sm font-semibold disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        {busy ? (
          <Loader2 size={16} className="animate-spin" aria-hidden="true" />
        ) : (
          <Upload size={16} aria-hidden="true" />
        )}
        {busy ? "Uploading…" : value ? "Replace image" : "Upload an image"}
      </button>

      <p className="text-muted-foreground text-xs mt-2">
        JPEG, PNG, WebP or AVIF. Large photos are shrunk to {MAX_WIDTH}px wide
        before uploading, so pages stay fast.
        {value && !hosted && (
          <>
            {" "}
            <span className="text-gold-ink font-medium">
              This listing still points at an image on someone else's server,
              which can disappear without warning.
            </span>
          </>
        )}
      </p>

      {error && (
        <p role="alert" className="text-destructive text-sm mt-2">
          {error}
        </p>
      )}
    </div>
  );
}
