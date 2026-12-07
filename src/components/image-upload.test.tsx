import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ImageUpload } from "./ImageUpload";

/**
 * What matters here is what reaches storage and what the operator is told when
 * it doesn't, not that a button renders.
 */

const uploads: { path: string; type: string }[] = [];
let uploadError: { message: string } | null = null;

vi.mock("@/lib/supabase", () => ({
  supabase: {
    storage: {
      from: () => ({
        upload: (path: string, _blob: Blob, opts: { contentType: string }) => {
          uploads.push({ path, type: opts.contentType });
          return Promise.resolve({ error: uploadError });
        },
        getPublicUrl: (path: string) => ({
          data: { publicUrl: `https://x.supabase.co/storage/v1/object/public/media/${path}` },
        }),
      }),
    },
  },
}));

/** A file the component will accept; decoding is stubbed per-test. */
function file(name: string, type: string, size = 400_000): File {
  const f = new File(["x"], name, { type });
  Object.defineProperty(f, "size", { value: size });
  return f;
}

function choose(container: HTMLElement, f: File) {
  const input = container.querySelector('input[type="file"]')!;
  fireEvent.change(input, { target: { files: [f] } });
}

beforeEach(() => {
  uploads.length = 0;
  uploadError = null;
  vi.clearAllMocks();
  // Small enough that targetSize returns scaled:false, so the original bytes
  // are stored and no canvas is needed.
  vi.stubGlobal("createImageBitmap", () =>
    Promise.resolve({ width: 1200, height: 800, close: () => {} }),
  );
});

describe("what gets uploaded", () => {
  it("stores the file under the folder it was given", async () => {
    const onUploaded = vi.fn();
    const { container } = render(
      <ImageUpload value="" onUploaded={onUploaded} folder="properties" />,
    );
    choose(container, file("front.jpg", "image/jpeg"));
    await waitFor(() => expect(uploads).toHaveLength(1));
    expect(uploads[0].path).toMatch(/^properties\/[\w-]+\.jpg$/);
  });

  it("hands back the public URL, not the storage path", async () => {
    const onUploaded = vi.fn();
    const { container } = render(
      <ImageUpload value="" onUploaded={onUploaded} folder="insights" />,
    );
    choose(container, file("hero.png", "image/png"));
    await waitFor(() => expect(onUploaded).toHaveBeenCalled());
    expect(onUploaded.mock.calls[0][0]).toMatch(
      /^https:\/\/x\.supabase\.co\/storage\/v1\/object\/public\/media\/insights\/[\w-]+\.png$/,
    );
  });
});

describe("what gets refused before any upload", () => {
  it("refuses a type the bucket would reject anyway", async () => {
    const onUploaded = vi.fn();
    const { container } = render(
      <ImageUpload value="" onUploaded={onUploaded} folder="properties" />,
    );
    choose(container, file("logo.svg", "image/svg+xml"));
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(uploads).toHaveLength(0);
    expect(onUploaded).not.toHaveBeenCalled();
  });

  it("refuses a file too large to decode", async () => {
    const { container } = render(
      <ImageUpload value="" onUploaded={vi.fn()} folder="properties" />,
    );
    choose(container, file("raw.jpg", "image/jpeg", 30 * 1024 * 1024));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(/under 25 MB/));
    expect(uploads).toHaveLength(0);
  });
});

describe("when something goes wrong", () => {
  it("says so plainly, without the provider's message", async () => {
    uploadError = { message: 'new row violates row-level security policy for table "objects"' };
    const onUploaded = vi.fn();
    const { container } = render(
      <ImageUpload value="" onUploaded={onUploaded} folder="properties" />,
    );
    choose(container, file("front.jpg", "image/jpeg"));
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    const text = screen.getByRole("alert").textContent!;
    expect(text).toMatch(/couldn't upload that just now/);
    // No policy names, no table names, no SQL.
    expect(text).not.toMatch(/row-level|objects|policy/i);
    expect(onUploaded).not.toHaveBeenCalled();
  });

  it("recovers when the image cannot be decoded despite its type", async () => {
    // A renamed or truncated file: the mime type says jpeg, the bytes don't.
    vi.stubGlobal("createImageBitmap", () => Promise.reject(new Error("decode failed")));
    const { container } = render(
      <ImageUpload value="" onUploaded={vi.fn()} folder="properties" />,
    );
    choose(container, file("broken.jpg", "image/jpeg"));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(/couldn't read that image/));
    expect(uploads).toHaveLength(0);
  });
});

describe("the hotlink warning", () => {
  it("warns while the field still points at someone else's server", () => {
    render(
      <ImageUpload
        value="https://encrypted-tbn0.gstatic.com/images?q=tbn:abc"
        onUploaded={vi.fn()}
        folder="properties"
      />,
    );
    expect(screen.getByText(/someone else's server/)).toBeInTheDocument();
  });

  it("stops warning once the image is ours", () => {
    render(
      <ImageUpload
        value="https://x.supabase.co/storage/v1/object/public/media/properties/a.jpg"
        onUploaded={vi.fn()}
        folder="properties"
      />,
    );
    expect(screen.queryByText(/someone else's server/)).not.toBeInTheDocument();
  });

  it("says nothing at all when the field is empty", () => {
    render(<ImageUpload value="" onUploaded={vi.fn()} folder="properties" />);
    expect(screen.queryByText(/someone else's server/)).not.toBeInTheDocument();
  });
});

describe("the button", () => {
  it("names the action, and changes it once an image is set", () => {
    const { rerender } = render(
      <ImageUpload value="" onUploaded={vi.fn()} folder="properties" />,
    );
    expect(screen.getByRole("button", { name: /Upload an image/ })).toBeInTheDocument();
    rerender(
      <ImageUpload value="https://example.com/a.jpg" onUploaded={vi.fn()} folder="properties" />,
    );
    expect(screen.getByRole("button", { name: /Replace image/ })).toBeInTheDocument();
  });
});
