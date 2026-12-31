import { newId, type Comparison } from "./comparison";

const PREFIX = "markdiff:comparison:";
export const keyOf = (id: string) => PREFIX + id;
export const isComparisonKey = (key: string | null) => key === null || key.startsWith(PREFIX);

function parse(raw: string | null): Comparison | null {
  if (!raw) return null;
  try {
    const c = JSON.parse(raw);
    const isId = (value: unknown) => value === null || typeof value === "string";
    const valid =
      [c.id, c.title, c.old, c.draft, c.rev].every((s) => typeof s === "string") &&
      isId(c.left) &&
      isId(c.right) &&
      typeof c.updatedAt === "number" &&
      Array.isArray(c.versions) &&
      c.versions.every(
        (v: Record<string, unknown> | null) =>
          v && [v.id, v.name, v.text].every((s) => typeof s === "string") && Number.isFinite(v.createdAt),
      );
    return valid ? c : null;
  } catch {
    return null;
  }
}

export function load(storage: Storage, id: string): Comparison | null {
  return parse(storage.getItem(keyOf(id)));
}

/** Newest first. An entry that can't be read is left out but never deleted. */
export function list(storage: Storage): Comparison[] {
  return Object.keys(storage)
    .filter((key) => key.startsWith(PREFIX))
    .map((key) => parse(storage.getItem(key)))
    .filter((c) => c !== null)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export type SaveResult =
  | { status: "saved"; comparison: Comparison }
  /** Another tab saved this comparison first. Ours was stored as a separate copy. */
  | { status: "copied"; comparison: Comparison }
  | { status: "failed" };

export function save(storage: Storage | null, c: Comparison): SaveResult {
  if (!storage) return { status: "failed" };
  try {
    const stored = load(storage, c.id);
    const conflict = stored !== null && stored.rev !== c.rev;
    const comparison = {
      ...c,
      ...(conflict && { id: newId(), title: `${c.title} (copy)` }),
      rev: newId(),
      updatedAt: Date.now(),
    };
    storage.setItem(keyOf(comparison.id), JSON.stringify(comparison));
    return { status: conflict ? "copied" : "saved", comparison };
  } catch {
    return { status: "failed" };
  }
}

export function remove(storage: Storage, id: string) {
  storage.removeItem(keyOf(id));
}

/** Null when the browser blocks storage, which makes even reading the property throw. */
export function openStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
