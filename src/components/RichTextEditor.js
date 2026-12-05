"use client";

import { Editor } from "@tinymce/tinymce-react";

export function RichTextEditor({ value = "", onChange, placeholder = "Tulis sinopsis film di sini..." }) {
  return (
    <div className="rounded-xl overflow-hidden border border-slate-200 bg-white">
      <Editor
        tinymceScriptSrc="/tinymce/tinymce.min.js"
        licenseKey="gpl"
        value={value}
        onEditorChange={(content) => onChange?.(content)}
        init={{
          height: 210,
          menubar: false,
          branding: false,
          promotion: false,
          statusbar: false,
          plugins: ["lists", "autolink"],
          toolbar:
            "undo redo | bold italic underline | bullist numlist | blockquote | removeformat",
          placeholder,
          content_style:
            "body { font-family: 'Plus Jakarta Sans', Arial, sans-serif; font-size: 13px; color: #1e293b; line-height: 1.55; margin: 10px 12px; }",
        }}
      />
    </div>
  );
}
