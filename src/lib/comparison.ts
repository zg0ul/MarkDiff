export type Version = { id: string; name: string; text: string; createdAt: number };
export type Side = "left" | "right";

/** Two texts side by side. Each side shows its own editable text (null) or a saved version (its id). */
export type Comparison = {
  id: string;
  title: string;
  old: string;
  draft: string;
  left: string | null;
  right: string | null;
  versions: Version[];
  updatedAt: number;
  /** Changes on every save, so a tab can tell that another tab saved in between. Empty until the first save. */
  rev: string;
};

// crypto.randomUUID is missing on plain http, for example when testing on a phone over the local network.
export const newId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(10)), (byte) => byte.toString(16).padStart(2, "0")).join("");

const UNTITLED = "Untitled comparison";

export function createComparison(title = UNTITLED, old = "", draft = ""): Comparison {
  return { id: newId(), title, old, draft, left: null, right: null, versions: [], updatedAt: Date.now(), rev: "" };
}

export function shownVersion(c: Comparison, side: Side): Version | undefined {
  return c.versions.find((v) => v.id === c[side]);
}

export function shownText(c: Comparison, side: Side): string {
  return shownVersion(c, side)?.text ?? (side === "left" ? c.old : c.draft);
}

export function nextVersionName(c: Comparison): string {
  const highest = c.versions.map((v) => Number(/^v(\d+)/i.exec(v.name)?.[1] ?? 0));
  return `v${Math.max(0, ...highest) + 1}`;
}

/** Saves the draft as a version. An empty left side then shows it, so the next edits are compared with it. */
export function addVersion(c: Comparison, name: string): Comparison {
  const version = { id: newId(), name: name.trim() || nextVersionName(c), text: c.draft, createdAt: Date.now() };
  const leftIsEmpty = shownText(c, "left") === "";
  return { ...c, versions: [version, ...c.versions], left: leftIsEmpty ? version.id : c.left };
}

/** Puts a file's text on one side. Text there that isn't saved anywhere becomes a version first. */
export function openText(c: Comparison, side: Side, fileName: string, text: string): Comparison {
  const field = side === "left" ? "old" : "draft";
  const replaced = c[field];
  const isKept = replaced.trim() === "" || replaced === text || c.versions.some((v) => v.text === replaced);
  const version = { id: newId(), name: `${nextVersionName(c)} (before ${fileName})`, text: replaced, createdAt: Date.now() };
  return {
    ...c,
    title: c.title === UNTITLED ? fileName : c.title,
    versions: isKept ? c.versions : [version, ...c.versions],
    [field]: text,
    [side]: null,
  };
}

/** Continues from a saved version. A draft that isn't saved anywhere becomes a version first. */
export function restoreVersion(c: Comparison, id: string): Comparison {
  const version = c.versions.find((v) => v.id === id);
  if (!version) return c;
  const draftIsSaved = c.draft.trim() === "" || c.versions.some((v) => v.text === c.draft);
  const kept = draftIsSaved ? c : addVersion(c, `${nextVersionName(c)} (draft before ${version.name})`);
  return { ...kept, left: c.left, draft: version.text, right: null };
}

export function removeVersion(c: Comparison, id: string): Comparison {
  return {
    ...c,
    versions: c.versions.filter((v) => v.id !== id),
    left: c.left === id ? null : c.left,
    right: c.right === id ? null : c.right,
  };
}

/** Puts a deleted version back without touching anything saved since. */
export function putVersionBack(c: Comparison, version: Version): Comparison {
  if (c.versions.some((v) => v.id === version.id)) return c;
  return { ...c, versions: [...c.versions, version].sort((a, b) => b.createdAt - a.createdAt) };
}

export function isBlank(c: Comparison): boolean {
  return !c.old.trim() && !c.draft.trim() && c.versions.length === 0;
}

export function toMarkdown(c: Comparison): string {
  const part = (heading: string, text: string) => {
    // The fence must be longer than any run of backticks in the text, or the text would close it.
    const longest = Math.max(2, ...(text.match(/`+/g) ?? []).map((run) => run.length));
    const fence = "`".repeat(longest + 1);
    return `## ${heading}\n\n${fence}\n${text}\n${fence}\n`;
  };
  return [
    `# ${c.title}\n`,
    part("Draft", c.draft),
    ...c.versions.map((v) => part(`${v.name} (${new Date(v.createdAt).toISOString()})`, v.text)),
    ...(c.old ? [part("Pasted text", c.old)] : []),
  ].join("\n");
}

const EXAMPLE_OLD = `# Weather CLI

A helpful command line tool that shows the weather.
It needs Node 18 or newer.

## Install

- Clone the repository.
- Run \`npm install\`.

## Usage

Run \`weather Amman\` to see the next 3 days.

## Limits

The free plan allows 200 requests a day.
`;

const EXAMPLE_NEW = `# Weather CLI

A small command line tool that shows the weather.
It needs Node 22 or newer.

## Install

- Run \`npm install --global weather-cli\`.

## Usage

Run \`weather Amman\` to see the next 7 days.
Add \`--json\` to use the result in a script.

## Limits

The free plan allows 80 requests a day.
`;

export const createExample = () => createComparison("Example: README", EXAMPLE_OLD, EXAMPLE_NEW);
