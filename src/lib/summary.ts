import { Change, presentableDiff } from "@codemirror/merge";

const WORD = /[\p{L}\p{M}\p{N}_'’-]+/gu;
const words = (text: string) => text.match(WORD)?.length ?? 0;
const isWord = (char: string | undefined) => !!char && /[\p{L}\p{M}\p{N}_]/u.test(char);

/** Differences in whole words. The library's own result can mark only the "20" when 200 becomes 80. */
export function wordDiff(a: string, b: string): Change[] {
  const result: Change[] = [];
  for (const change of presentableDiff(a, b, { scanLimit: 500, timeout: 100 })) {
    let { fromA, toA, fromB, toB } = change;
    // The text around a change is the same on both sides, so both ends move together.
    const splitsStart = isWord(a[fromA]) || isWord(b[fromB]);
    while (splitsStart && fromA > 0 && fromB > 0 && isWord(a[fromA - 1]) && a[fromA - 1] === b[fromB - 1]) {
      fromA--;
      fromB--;
    }
    const splitsEnd = isWord(a[toA - 1]) || isWord(b[toB - 1]);
    while (splitsEnd && isWord(a[toA]) && a[toA] === b[toB]) {
      toA++;
      toB++;
    }
    const last = result.at(-1);
    if (last && (fromA <= last.toA || fromB <= last.toB)) result[result.length - 1] = new Change(last.fromA, toA, last.fromB, toB);
    else result.push(new Change(fromA, toA, fromB, toB));
  }
  return result;
}

/** Placeholders such as {{name}} and {name}. JSON braces don't match, because their keys are quoted. */
function variables(text: string): Set<string> {
  const found = text.matchAll(/\{\{\s*([^{}]+?)\s*\}\}|\{([A-Za-z_]\w*)\}/g);
  return new Set(Array.from(found, (m) => (m[1] ? `{{${m[1]}}}` : `{${m[2]}}`)));
}

export function summarize(before: string, after: string) {
  const changes = wordDiff(before, after);
  const [had, has] = [variables(before), variables(after)];
  return {
    same: before === after,
    wordsAdded: changes.reduce((sum, c) => sum + words(after.slice(c.fromB, c.toB)), 0),
    wordsRemoved: changes.reduce((sum, c) => sum + words(before.slice(c.fromA, c.toA)), 0),
    lengthBefore: before.length,
    lengthAfter: after.length,
    variablesAdded: [...has].filter((v) => !had.has(v)),
    variablesRemoved: [...had].filter((v) => !has.has(v)),
  };
}
