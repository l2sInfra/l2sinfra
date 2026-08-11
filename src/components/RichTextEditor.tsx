import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import { TableKit } from "@tiptap/extension-table";
import { parseVideo } from "@/lib/video";
import {
  Bold, Italic, Strikethrough, List, ListOrdered, Quote,
  Heading2, Heading3, Image as ImageIcon, Link as LinkIcon, Minus, Undo, Redo,
  Table as TableIcon, Rows3, Columns3, Trash2, Youtube
} from "lucide-react";


interface RichTextEditorProps {
  content: string;
  onChange: (html: string) => void;
  placeholder?: string;
}

export function RichTextEditor({ content, onChange, placeholder = "Start writing..." }: RichTextEditorProps) {
  const editor = useEditor({
    extensions: [
      StarterKit,
      Image.configure({ inline: false }),
      Link.configure({ openOnClick: false }),
      Placeholder.configure({ placeholder }),
      // Tables were absent entirely, so a pasted one was flattened to
      // paragraphs on the way in and there was no way to make a new one.
      TableKit.configure({ table: { resizable: true } }),
    ],
    content,
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
  });

  if (!editor) return null;

  const btn = (active: boolean) =>
    `p-2 rounded text-sm transition-colors ${active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground hover:bg-surface-subtle"}`;

  const addImage = () => {
    const url = window.prompt("Image URL:");
    if (!url) return;
    // Ask for alt text at the point of insertion. There was no way to set it
    // before, so every image an author placed shipped without one.
    const alt = window.prompt("Describe the image for screen readers (leave blank if decorative):") ?? "";
    editor.chain().focus().setImage({ src: url, alt }).run();
  };

  const addVideo = () => {
    const url = window.prompt("YouTube or Vimeo URL:");
    if (!url) return;
    const v = parseVideo(url);
    if (!v) {
      window.alert("That doesn't look like a YouTube or Vimeo link. Only those two are supported.");
      return;
    }
    // Inserted as raw HTML because the render path sanitises iframes against
    // the same allowlist — see src/lib/sanitize.ts.
    editor.chain().focus().insertContent(
      `<figure class="video"><iframe src="${v.src}" title="${v.title}" allowfullscreen></iframe></figure><p></p>`,
    ).run();
  };

  const inTable = editor.isActive("table");

  const addLink = () => {
    const url = window.prompt("Link URL:");
    if (url) editor.chain().focus().setLink({ href: url }).run();
  };

  return (
    <div className="border border-border rounded-lg overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap gap-1 p-2 border-b border-border bg-secondary">
        <button type="button" onClick={() => editor.chain().focus().undo().run()} className={btn(false)} title="Undo"><Undo size={15} /></button>
        <button type="button" onClick={() => editor.chain().focus().redo().run()} className={btn(false)} title="Redo"><Redo size={15} /></button>
        <div className="w-px h-6 bg-border mx-1 self-center" />
        <button type="button" onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} className={btn(editor.isActive("heading", { level: 2 }))} title="Heading 2"><Heading2 size={15} /></button>
        <button type="button" onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} className={btn(editor.isActive("heading", { level: 3 }))} title="Heading 3"><Heading3 size={15} /></button>
        <div className="w-px h-6 bg-border mx-1 self-center" />
        <button type="button" onClick={() => editor.chain().focus().toggleBold().run()} className={btn(editor.isActive("bold"))} title="Bold"><Bold size={15} /></button>
        <button type="button" onClick={() => editor.chain().focus().toggleItalic().run()} className={btn(editor.isActive("italic"))} title="Italic"><Italic size={15} /></button>
        <button type="button" onClick={() => editor.chain().focus().toggleStrike().run()} className={btn(editor.isActive("strike"))} title="Strikethrough"><Strikethrough size={15} /></button>
        <div className="w-px h-6 bg-border mx-1 self-center" />
        <button type="button" onClick={() => editor.chain().focus().toggleBulletList().run()} className={btn(editor.isActive("bulletList"))} title="Bullet list"><List size={15} /></button>
        <button type="button" onClick={() => editor.chain().focus().toggleOrderedList().run()} className={btn(editor.isActive("orderedList"))} title="Numbered list"><ListOrdered size={15} /></button>
        <button type="button" onClick={() => editor.chain().focus().toggleBlockquote().run()} className={btn(editor.isActive("blockquote"))} title="Blockquote"><Quote size={15} /></button>
        <button type="button" onClick={() => editor.chain().focus().setHorizontalRule().run()} className={btn(false)} title="Divider"><Minus size={15} /></button>
        <div className="w-px h-6 bg-border mx-1 self-center" />
        <button type="button" onClick={addLink} className={btn(editor.isActive("link"))} title="Add link"><LinkIcon size={15} /></button>
        <button type="button" onClick={addImage} className={btn(false)} title="Add image"><ImageIcon size={15} /></button>
        <button type="button" onClick={addVideo} className={btn(false)} title="Embed YouTube or Vimeo"><Youtube size={15} /></button>
        <div className="w-px h-6 bg-border mx-1 self-center" />
        <button
          type="button"
          onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
          className={btn(inTable)}
          title="Insert table"
        ><TableIcon size={15} /></button>
        {inTable && (
          <>
            <button type="button" onClick={() => editor.chain().focus().addRowAfter().run()} className={btn(false)} title="Add row"><Rows3 size={15} /></button>
            <button type="button" onClick={() => editor.chain().focus().addColumnAfter().run()} className={btn(false)} title="Add column"><Columns3 size={15} /></button>
            <button type="button" onClick={() => editor.chain().focus().deleteRow().run()} className={btn(false)} title="Delete row"><Rows3 size={15} className="opacity-50" /></button>
            <button type="button" onClick={() => editor.chain().focus().deleteColumn().run()} className={btn(false)} title="Delete column"><Columns3 size={15} className="opacity-50" /></button>
            <button type="button" onClick={() => editor.chain().focus().deleteTable().run()} className={btn(false)} title="Delete table"><Trash2 size={15} /></button>
          </>
        )}
      </div>

      {/* Editor content */}
      <EditorContent
        editor={editor}
        className="prose prose-sm max-w-none prose-a:text-gold-ink prose-a:underline min-h-[300px] p-4 bg-background text-foreground focus:outline-none [&_.ProseMirror]:outline-none [&_.ProseMirror]:min-h-[280px] [&_.ProseMirror_p.is-editor-empty:first-child::before]:text-muted-foreground [&_.ProseMirror_p.is-editor-empty:first-child::before]:content-[attr(data-placeholder)] [&_.ProseMirror_p.is-editor-empty:first-child::before]:float-left [&_.ProseMirror_p.is-editor-empty:first-child::before]:pointer-events-none"
      />
    </div>
  );
}
