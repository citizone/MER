"use client";

import React, { useEffect, useRef } from "react";
import dynamic from "next/dynamic";

// ─────────────────────────────────────────────────────────────────────────────
// Rich text editor for the Botble-style product/blog editors, using the
// Velzon template's CKEditor 5 classic build (same config shape as
// template_admin's add-product screen). Loaded client-only; the value
// is HTML, kept in sync both ways so "Add media" can append an image
// from outside. The backend sanitizes stored HTML on save.
// ─────────────────────────────────────────────────────────────────────────────

const CKEditor = dynamic(
  () =>
    import("@ckeditor/ckeditor5-react").then(mod => ({
      default: mod.CKEditor,
    })),
  { ssr: false }
) as React.ComponentType<any>;

let classicEditorPromise: Promise<any> | null = null;
const loadClassicEditor = (): Promise<any> => {
  if (!classicEditorPromise) {
    classicEditorPromise = import(
      "@ckeditor/ckeditor5-build-classic"
    ).then(mod => mod.default);
  }
  return classicEditorPromise;
};

export interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  /** Minimum editing height in px (default 220). */
  minHeight?: number;
  ariaLabel?: string;
}

export default function RichTextEditor({
  value,
  onChange,
  minHeight = 220,
  ariaLabel,
}: RichTextEditorProps) {
  const [editorClass, setEditorClass] = React.useState<any>(null);
  const instanceRef = useRef<any>(null);
  const valueRef = useRef(value);
  valueRef.current = value;

  useEffect(() => {
    let mounted = true;
    void loadClassicEditor().then(cls => {
      if (mounted) setEditorClass(() => cls);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // External value changes (media insert, record load) push into the
  // editor; echoes of the user's own typing are already equal.
  useEffect(() => {
    const editor = instanceRef.current;
    if (editor && editor.getData() !== value) {
      editor.setData(value ?? "");
    }
  }, [value]);

  if (!editorClass) {
    return (
      <div
        className="border rounded bg-light d-flex align-items-center justify-content-center text-muted fs-13"
        style={{ minHeight }}
        aria-label={ariaLabel}
      >
        <span className="spinner-border spinner-border-sm me-2" />
      </div>
    );
  }

  return (
    <div className="mer-rich-editor" style={{ ["--mer-editor-min" as any]: `${minHeight}px` }}>
      <style>{`.mer-rich-editor .ck-editor__editable_inline{min-height:var(--mer-editor-min)}`}</style>
      <CKEditor
        editor={editorClass}
        config={{
          licenseKey: "GPL",
          removePlugins: [
            "CloudServices",
            "EasyImage",
            "CKBox",
            "CKBoxUploadAdapter",
            "CKBoxUtils",
          ],
          toolbar: [
            "heading",
            "|",
            "bold",
            "italic",
            "underline",
            "link",
            "bulletedList",
            "numberedList",
            "blockQuote",
            "insertTable",
            "|",
            "undo",
            "redo",
          ],
        }}
        data={value ?? ""}
        onReady={(editor: any) => {
          instanceRef.current = editor;
          if (editor.getData() !== valueRef.current) {
            editor.setData(valueRef.current ?? "");
          }
        }}
        onChange={(_event: unknown, editor: any) => {
          onChange(editor.getData());
        }}
      />
    </div>
  );
}
