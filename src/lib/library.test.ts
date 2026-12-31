import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createComparison } from "./comparison";
import { keyOf, list, load, save } from "./library";

/** Enough of Storage for the library, with a size limit like a browser's. */
function fakeStorage(limit = Infinity): Storage {
  const data: Record<string, string> = {};
  const methods = {
    getItem: (key: string) => data[key] ?? null,
    setItem: (key: string, value: string) => {
      const used = Object.entries({ ...data, [key]: value }).reduce((n, [k, v]) => n + k.length + v.length, 0);
      if (used > limit) throw new DOMException("full", "QuotaExceededError");
      data[key] = value;
    },
    removeItem: (key: string) => void delete data[key],
  };
  return new Proxy(data, { get: (_, key) => methods[key as keyof typeof methods] }) as unknown as Storage;
}

function saved(storage: Storage, draft: string) {
  const result = save(storage, createComparison("Prompt", "", draft));
  if (result.status !== "saved") throw new Error(result.status);
  return result.comparison;
}

describe("library", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("keeps a draft however long it was left alone", () => {
    const storage = fakeStorage();
    const { id } = saved(storage, "my draft");
    vi.advanceTimersByTime(400 * 24 * 3600 * 1000);
    saved(storage, "something newer");
    expect(load(storage, id)?.draft).toBe("my draft");
    expect(list(storage).map((c) => c.draft)).toEqual(["something newer", "my draft"]);
  });

  it("keeps both texts when two tabs edit the same comparison", () => {
    const storage = fakeStorage();
    const opened = saved(storage, "start");
    save(storage, { ...opened, draft: "tab one" });
    const second = save(storage, { ...opened, draft: "tab two" });
    expect(second.status).toBe("copied");
    expect(load(storage, opened.id)?.draft).toBe("tab one");
    expect(list(storage).map((c) => c.draft).sort()).toEqual(["tab one", "tab two"]);
  });

  it("says so when the storage is full, and keeps the last good save", () => {
    const storage = fakeStorage(600);
    const opened = saved(storage, "short");
    expect(save(storage, { ...opened, draft: "x".repeat(1000) }).status).toBe("failed");
    expect(load(storage, opened.id)?.draft).toBe("short");
    expect(save(null, opened).status).toBe("failed");
  });

  it("skips entries it can't read without deleting them", () => {
    const storage = fakeStorage();
    storage.setItem(keyOf("broken"), "{");
    storage.setItem(keyOf("wrong"), JSON.stringify({ id: "wrong", versions: [null] }));
    saved(storage, "fine");
    expect(list(storage)).toHaveLength(1);
    expect(storage.getItem(keyOf("broken"))).toBe("{");
  });
});
