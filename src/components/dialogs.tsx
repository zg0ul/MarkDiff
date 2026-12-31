"use client";

import { Trash2, X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import type { Version } from "@/lib/comparison";

function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
    // showModal focuses the first button, which is Close, so Enter would cancel instead of save.
    ref.current?.querySelector<HTMLInputElement>("input[name]")?.select();
  }, []);
  return (
    <dialog ref={ref} className="dialog" aria-label={title} onClose={onClose} onClick={(e) => e.target === ref.current && ref.current?.close()}>
      <div className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button className="button icon -me-2" aria-label="Close" onClick={() => ref.current?.close()}><X /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function SaveVersionDialog({ suggestion, onSave, onClose }: { suggestion: string; onSave: (name: string) => void; onClose: () => void }) {
  return (
    <Dialog title="Save version" onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onSave(String(new FormData(event.currentTarget).get("name")));
          onClose();
        }}
      >
        <label className="block text-sm text-muted" htmlFor="version-name">Name it by what changed, so you can find it later.</label>
        <input id="version-name" name="name" className="field mt-2" defaultValue={suggestion} autoComplete="off" placeholder="v3, shorter tone" dir="auto" />
        <button className="button primary mt-4 w-full">Save version</button>
      </form>
    </Dialog>
  );
}

export function VersionsDialog({ versions, onRename, onDelete, onClose }: { versions: Version[]; onRename: (id: string, name: string) => void; onDelete: (version: Version) => void; onClose: () => void }) {
  return (
    <Dialog title="Saved versions" onClose={onClose}>
      {versions.length === 0 && <p className="text-sm text-muted">No versions yet. Save one to compare your next edits with it.</p>}
      <ul className="-mx-1 max-h-[50vh] overflow-y-auto p-1">
        {versions.map((v) => (
          <li key={v.id} className="flex items-center gap-2 py-1.5">
            <input
              className="field min-w-0 flex-1"
              aria-label={`Rename ${v.name}`}
              defaultValue={v.name}
              dir="auto"
              onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
              onBlur={(e) => {
                const name = e.target.value.trim();
                if (name) onRename(v.id, name);
                else e.target.value = v.name;
              }}
            />
            <span className="hidden text-xs text-muted sm:block">{when(v.createdAt)}</span>
            <button className="button icon" aria-label={`Delete ${v.name}`} onClick={() => onDelete(v)}><Trash2 /></button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}

export const when = (time: number) => new Date(time).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
