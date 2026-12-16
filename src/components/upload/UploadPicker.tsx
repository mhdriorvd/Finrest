"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { CameraIcon, FileIcon, ImageIcon, UploadIcon } from "@/src/components/ui/Icons";
import { IMAGE_TYPES } from "@/src/lib/scan/image";

const DOCUMENT_ACCEPT = ".pdf,.xlsx,.csv,application/pdf,text/csv";

function Choice({
  icon,
  title,
  hint,
  onClick,
}: {
  icon: ReactNode;
  title: string;
  hint: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full min-h-[72px] items-center gap-3.5 rounded-[16px] px-4 py-3 text-left transition-colors hover:border-[var(--border-input-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-focus)]"
      style={{ backgroundColor: "var(--bg-surface)", border: "1px solid var(--border-subtle)" }}
    >
      <span
        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px]"
        style={{ backgroundColor: "var(--brand-tint)", color: "var(--brand-text-on-tint)" }}
      >
        {icon}
      </span>
      <span className="min-w-0">
        <span
          className="block text-base font-bold leading-[1.5]"
          style={{ color: "var(--text-primary)" }}
        >
          {title}
        </span>
        <span
          className="block text-sm font-normal leading-[1.5]"
          style={{ color: "var(--text-secondary)" }}
        >
          {hint}
        </span>
      </span>
    </button>
  );
}

export function UploadPicker({
  onFile,
  onOpenCamera,
}: {
  onFile: (file: File) => void;
  onOpenCamera: () => void;
}) {
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const documentInputRef = useRef<HTMLInputElement | null>(null);
  const [isTouch, setIsTouch] = useState(false);
  const [dragging, setDragging] = useState(false);
  const onFileRef = useRef(onFile);
  onFileRef.current = onFile;

  useEffect(() => {
    setIsTouch(window.matchMedia("(pointer: coarse)").matches);

    // Listening on the window keeps a file dropped beside the box from replacing the page.
    function onDragOver(e: DragEvent) {
      if (!e.dataTransfer?.types.includes("Files")) return;
      e.preventDefault();
      setDragging(true);
    }
    function onDragLeave(e: DragEvent) {
      if (!e.relatedTarget) setDragging(false);
    }
    function onDrop(e: DragEvent) {
      const file = e.dataTransfer?.files[0];
      setDragging(false);
      if (!file) return;
      e.preventDefault();
      onFileRef.current(file);
    }
    function onPaste(e: ClipboardEvent) {
      const file = e.clipboardData?.files[0];
      if (!file) return;
      e.preventDefault();
      onFileRef.current(file);
    }
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDrop);
    window.addEventListener("paste", onPaste);
    return () => {
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("drop", onDrop);
      window.removeEventListener("paste", onPaste);
    };
  }, []);

  function takeFile(input: HTMLInputElement) {
    const file = input.files?.[0];
    // Cleared so choosing the same file again still triggers a change.
    input.value = "";
    if (file) onFile(file);
  }

  return (
    <div className="flex flex-1 flex-col gap-2.5 pt-2">
      {isTouch ? (
        <button
          type="button"
          onClick={onOpenCamera}
          className="flex min-h-[148px] w-full flex-1 flex-col items-center justify-center gap-1 rounded-[16px] px-4 py-5 text-center transition-colors hover:border-[var(--border-input-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-focus)]"
          style={{ backgroundColor: "var(--bg-surface)", border: "1px solid var(--border-subtle)" }}
        >
          <span
            className="mb-2 inline-flex h-16 w-16 items-center justify-center rounded-full"
            style={{ backgroundColor: "var(--brand-tint)", color: "var(--brand-text-on-tint)" }}
          >
            <CameraIcon size={28} />
          </span>
          <span
            className="block text-base font-bold leading-[1.5]"
            style={{ color: "var(--text-primary)" }}
          >
            Take a photo
          </span>
          <span
            className="block text-sm font-normal leading-[1.5]"
            style={{ color: "var(--text-secondary)" }}
          >
            Point your camera at a receipt
          </span>
        </button>
      ) : (
        <div
          className="flex min-h-[148px] flex-1 flex-col items-center justify-center gap-1.5 rounded-[16px] px-4 py-6 text-center transition-colors"
          style={{
            border: `1.5px dashed ${dragging ? "var(--brand-focus)" : "var(--border-control)"}`,
            backgroundColor: dragging ? "var(--brand-tint)" : "transparent",
            color: "var(--text-secondary)",
          }}
        >
          <UploadIcon size={24} style={{ color: "var(--brand-accent)" }} />
          <p className="text-base font-bold leading-[1.5]" style={{ color: "var(--text-primary)" }}>
            Drop a receipt or file here
          </p>
          <p className="text-sm font-normal leading-[1.5]">or paste a screenshot with Ctrl+V</p>
        </div>
      )}

      <Choice
        icon={<ImageIcon size={21} />}
        title={isTouch ? "Choose from gallery" : "Choose an image"}
        hint="Receipt photo or payment screenshot"
        onClick={() => imageInputRef.current?.click()}
      />
      <Choice
        icon={<FileIcon size={21} />}
        title="Upload a document"
        hint="PDF, Excel, or CSV"
        onClick={() => documentInputRef.current?.click()}
      />

      <input
        ref={imageInputRef}
        type="file"
        accept={IMAGE_TYPES.join(",")}
        aria-label="Image file"
        tabIndex={-1}
        className="sr-only"
        onChange={(e) => takeFile(e.currentTarget)}
      />
      <input
        ref={documentInputRef}
        type="file"
        accept={DOCUMENT_ACCEPT}
        aria-label="Document file"
        tabIndex={-1}
        className="sr-only"
        onChange={(e) => takeFile(e.currentTarget)}
      />

      <p
        className="pt-1.5 text-center text-sm font-normal leading-[1.5]"
        style={{ color: "var(--text-secondary)" }}
      >
        Read on this device. Never uploaded.
      </p>
    </div>
  );
}
