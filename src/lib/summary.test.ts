import { expect, it } from "vitest";
import { summarize, wordDiff } from "./summary";

it("counts changed words and flags changed variables", () => {
  const s = summarize("You are a helpful agent for {{ company }}.", "You are a concise agent for {name}.");
  expect(s).toMatchObject({ same: false, variablesAdded: ["{name}"], variablesRemoved: ["{{company}}"] });
  expect([s.wordsAdded, s.wordsRemoved]).toEqual([2, 2]);
});

it("counts words in Arabic", () => {
  expect(summarize("أنت مساعد", "أنت مساعد لطيف")).toMatchObject({ wordsAdded: 1, wordsRemoved: 0 });
});

it("doesn't take JSON for variables", () => {
  expect(summarize("", '{"name": {"first": 1}}').variablesAdded).toEqual([]);
});

it("marks whole words, so 200 becoming 80 never reads as 2080", () => {
  const marked = (a: string, b: string) => wordDiff(a, b).map((c) => [a.slice(c.fromA, c.toA), b.slice(c.fromB, c.toB)]);
  expect(marked("under 200 words", "under 80 words")).toEqual([["200", "80"]]);
  expect(marked("refunds.", "refunds or discounts.")).toEqual([["", " or discounts"]]);
  expect(marked("a cat", "a cats")).toEqual([["cat", "cats"]]);
  expect(marked("same", "same")).toEqual([]);
});

it("covers exactly the text that differs", () => {
  const samples = ["", "one two 300", "one 2 3000 four", "x{{a}}y", "أنت مساعد", "one\n\ntwo", "one two\nthree 30"];
  for (const a of samples)
    for (const b of samples) {
      let [atA, atB] = [0, 0];
      for (const c of [...wordDiff(a, b), { fromA: a.length, toA: a.length, fromB: b.length, toB: b.length }]) {
        expect(a.slice(atA, c.fromA)).toBe(b.slice(atB, c.fromB));
        [atA, atB] = [c.toA, c.toB];
      }
    }
});
