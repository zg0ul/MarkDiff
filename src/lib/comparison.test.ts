import { describe, expect, it } from "vitest";
import { addVersion, createComparison, nextVersionName, openText, putVersionBack, removeVersion, restoreVersion, shownText, toMarkdown } from "./comparison";

describe("versions", () => {
  it("compares the next edits with the first saved version", () => {
    const c = addVersion(createComparison("P", "", "one"), "");
    expect(c.versions[0].name).toBe("v1");
    expect(shownText({ ...c, draft: "two" }, "left")).toBe("one");
  });

  it("leaves a filled left side alone", () => {
    expect(shownText(addVersion(createComparison("P", "old", "new"), "v1"), "left")).toBe("old");
  });

  it("saves an unsaved draft before a version replaces it", () => {
    const first = addVersion(createComparison("P", "", "one"), "v1, short");
    const restored = restoreVersion({ ...first, draft: "unsaved work" }, first.versions[0].id);
    expect(restored.draft).toBe("one");
    expect(restored.versions.map((v) => v.text)).toEqual(["unsaved work", "one"]);
    expect(restoreVersion(restored, first.versions[0].id).versions).toHaveLength(2);
  });

  it("keeps the text that an opened file replaces", () => {
    const c = openText(createComparison(undefined, "old", "unsaved work"), "right", "notes.md", "from the file");
    expect([c.title, c.old, c.draft, c.versions[0].text]).toEqual(["notes.md", "old", "from the file", "unsaved work"]);
    expect(openText(createComparison(), "left", "a.md", "x").versions).toEqual([]);
  });

  it("counts on from the highest version number", () => {
    const c = addVersion(addVersion(createComparison(), "v7, shorter"), "final");
    expect(nextVersionName(c)).toBe("v8");
  });

  it("falls back to the pasted text when the shown version is deleted, and can put it back", () => {
    const c = addVersion(createComparison("P", "", "one"), "v1");
    const without = removeVersion(c, c.versions[0].id);
    expect([without.left, without.versions]).toEqual([null, []]);
    const later = addVersion(without, "v2");
    expect(putVersionBack(later, c.versions[0]).versions).toHaveLength(2);
  });
});

it("exports a prompt that contains code fences", () => {
  expect(toMarkdown(createComparison("P", "", "```\ncode\n```"))).toContain("````\n```\ncode\n```\n````");
});
