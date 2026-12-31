"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createExample, isBlank, putVersionBack, type Comparison, type Version } from "@/lib/comparison";
import { isComparisonKey, keyOf, list, load, openStorage, remove, save } from "@/lib/library";

const SAVE_DELAY = 300;
export type SaveState = "new" | "saving" | "saved" | "failed";

/** The open comparison, saved shortly after every change, and the list of all saved ones. */
export function useLibrary(notify: (message: string) => void) {
  const [current, setCurrent] = useState<Comparison | null>(null);
  const [all, setAll] = useState<Comparison[]>([]);
  const [state, setState] = useState<SaveState>("new");
  const storage = useRef<Storage | null>(null);
  const latest = useRef<Comparison | null>(null);
  const unsaved = useRef(false);
  const timer = useRef<number>();
  /** Another tab deleted the open comparison, so its text exists only here. */
  const orphaned = useRef(false);
  /** Old ID to new ID for comparisons that a conflict turned into a copy. */
  const copies = useRef(new Map<string, string>());

  const show = useCallback((c: Comparison, next: SaveState) => {
    latest.current = c;
    orphaned.current = false;
    setCurrent(c);
    setState(next);
    // The address names the open comparison, so a reload or a duplicated tab opens the same one.
    // What follows "?" stays, because the visit counter reads its opt-out and campaign tags there.
    window.history.replaceState(null, "", c.rev ? `#${c.id}` : window.location.pathname + window.location.search);
  }, []);

  const refresh = useCallback(() => setAll(storage.current ? list(storage.current) : []), []);

  /** Saves what is waiting. False means the text exists only in this tab. */
  const flush = useCallback((): boolean => {
    window.clearTimeout(timer.current);
    if (!unsaved.current || !latest.current) return true;
    const { id } = latest.current;
    const result = save(storage.current, latest.current);
    if (result.status === "failed") {
      setState("failed");
      return false;
    }
    unsaved.current = false;
    show(result.comparison, "saved");
    refresh();
    if (result.status === "copied") {
      copies.current.set(id, result.comparison.id);
      notify("Another tab changed this comparison, so your text was saved as a copy.");
    }
    return true;
  }, [notify, refresh, show]);

  const edit = useCallback(
    (change: (c: Comparison) => Comparison) => {
      if (!latest.current) return;
      const next = change(latest.current);
      latest.current = next;
      setCurrent(next);
      if (!next.rev && isBlank(next)) return;
      unsaved.current = true;
      setState((s) => (s === "failed" ? s : "saving"));
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(flush, SAVE_DELAY);
    },
    [flush],
  );

  const open = useCallback(
    (c: Comparison): boolean => {
      // Not saved sooner, because that would undo the other tab's delete while nobody needs the text.
      if (orphaned.current) unsaved.current = true;
      if (!flush()) {
        notify("This comparison isn't saved yet. Download it before you open another one.");
        return false;
      }
      show(c, c.rev ? "saved" : "new");
      return true;
    },
    [flush, notify, show],
  );

  /** Deletes the open comparison and returns it, so it can be brought back. */
  const discard = useCallback((): Comparison | null => {
    // Saving first turns a conflict with another tab into a copy, and only that copy is deleted.
    flush();
    const gone = latest.current;
    window.clearTimeout(timer.current);
    unsaved.current = false;
    if (gone && storage.current && load(storage.current, gone.id)?.rev === gone.rev) remove(storage.current, gone.id);
    const rest = storage.current ? list(storage.current) : [];
    setAll(rest);
    show(rest[0] ?? createExample(), rest[0] ? "saved" : "new");
    return gone;
  }, [flush, show]);

  /** Undoes a delete. The stored copy is gone, so this is a first save again. False means nothing changed. */
  const bringBack = useCallback(
    (c: Comparison): boolean => {
      if (!open({ ...c, rev: "" })) return false;
      unsaved.current = true;
      flush();
      return true;
    },
    [flush, open],
  );

  /** Undoes deleting a version, in the comparison it came from even if another one is open now. */
  const bringVersionBack = useCallback(
    (from: string, version: Version): boolean => {
      let id = from;
      while (copies.current.has(id)) id = copies.current.get(id)!;
      if (latest.current?.id === id) {
        edit((c) => putVersionBack(c, version));
        return true;
      }
      const owner = storage.current && load(storage.current, id);
      if (!owner || save(storage.current, putVersionBack(owner, version)).status === "failed") {
        notify(owner ? "The version can’t be stored right now. Try Undo again." : "Bring back its comparison first, then try Undo again.");
        return false;
      }
      refresh();
      return true;
    },
    [edit, notify, refresh],
  );

  useEffect(() => {
    storage.current = openStorage();
    const fromAddress = () => {
      const id = window.location.hash.slice(1);
      return id && storage.current ? load(storage.current, id) : null;
    };
    const first = fromAddress() ?? (storage.current ? list(storage.current)[0] : undefined);
    show(first ?? createExample(), first ? "saved" : "new");
    refresh();

    const onHash = () => {
      const target = fromAddress();
      if (target && target.id !== latest.current?.id) open(target);
    };
    const onStorage = (event: StorageEvent) => {
      if (event.storageArea !== storage.current || !isComparisonKey(event.key)) return;
      refresh();
      const mine = latest.current;
      if (!mine?.rev || unsaved.current || (event.key !== null && event.key !== keyOf(mine.id))) return;
      const theirs = load(storage.current!, mine.id);
      if (theirs) return show(theirs, "saved");
      show({ ...mine, rev: "" }, "new");
      orphaned.current = true;
      notify("This comparison was deleted in another tab. Your text is still here, and editing it saves it again.");
    };
    const onHide = () => void flush();
    const onLeave = (event: BeforeUnloadEvent) => {
      if (!flush()) event.preventDefault();
    };
    window.addEventListener("hashchange", onHash);
    window.addEventListener("storage", onStorage);
    window.addEventListener("pagehide", onHide);
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("beforeunload", onLeave);
    return () => {
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pagehide", onHide);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("beforeunload", onLeave);
    };
  }, [flush, notify, open, refresh, show]);

  return { current, all, state, edit, open, flush, discard, bringBack, bringVersionBack };
}
