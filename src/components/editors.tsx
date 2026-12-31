"use client";

import { useEffect, useRef } from "react";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { goToNextChunk, goToPreviousChunk, MergeView, unifiedMergeView } from "@codemirror/merge";
import { Annotation, EditorState, Transaction, type Extension } from "@codemirror/state";
import { drawSelection, EditorView, keymap, lineNumbers, placeholder } from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { wordDiff } from "@/lib/summary";

const fromOutside = Annotation.define<boolean>();
const collapse = { margin: 3, minSize: 6 };
const diffConfig = { override: wordDiff };

const highlight = HighlightStyle.define([
  { tag: tags.heading, fontWeight: "700" },
  { tag: tags.strong, fontWeight: "700" },
  { tag: tags.emphasis, fontStyle: "italic" },
  { tag: [tags.processingInstruction, tags.url, tags.contentSeparator], color: "var(--muted)" },
]);

type Pane = { text: string; readOnly: boolean; label: string; hint: string; onChange: (text: string) => void };

function extensions(pane: Pane, onChange: (text: string) => void): Extension[] {
  return [
    lineNumbers(),
    history(),
    drawSelection(),
    keymap.of([...defaultKeymap, ...historyKeymap]),
    markdown({ base: markdownLanguage }),
    syntaxHighlighting(highlight),
    EditorView.lineWrapping,
    EditorView.perLineTextDirection.of(true),
    EditorView.contentAttributes.of({ "aria-label": pane.label, spellcheck: "false" }),
    placeholder(pane.hint),
    EditorState.readOnly.of(pane.readOnly),
    EditorView.updateListener.of((update) => {
      if (update.docChanged && !update.transactions.some((t) => t.annotation(fromOutside))) {
        onChange(update.state.doc.toString());
      }
    }),
  ];
}

/** Brings in text that changed elsewhere, such as in another tab, without making it undoable here. */
function sync(view: EditorView | undefined, text: string) {
  if (!view || view.state.doc.toString() === text) return;
  view.dispatch({
    changes: { from: 0, to: view.state.doc.length, insert: text },
    annotations: [fromOutside.of(true), Transaction.addToHistory.of(false)],
  });
}

export type MergeHandle = { next: () => void; previous: () => void };

/** Mounts once. Give it a new key to show other sources, so undo can't bring back another version's text. */
export function MergeEditors({
  left,
  right,
  onlyChanges,
  handle,
}: {
  left: Pane;
  right: Pane;
  onlyChanges: boolean;
  handle: React.MutableRefObject<MergeHandle | null>;
}) {
  const host = useRef<HTMLDivElement>(null);
  const merge = useRef<MergeView>();
  const latest = useRef({ left, right });
  latest.current = { left, right };

  useEffect(() => {
    const { left, right } = latest.current;
    const view = new MergeView({
      a: { doc: left.text, extensions: extensions(left, (t) => latest.current.left.onChange(t)) },
      b: { doc: right.text, extensions: extensions(right, (t) => latest.current.right.onChange(t)) },
      parent: host.current!,
      diffConfig,
    });
    merge.current = view;
    const go = (command: typeof goToNextChunk) => () => {
      command(view.b);
      view.b.focus();
    };
    handle.current = { next: go(goToNextChunk), previous: go(goToPreviousChunk) };
    return () => {
      view.destroy();
      handle.current = null;
    };
  }, [handle]);

  useEffect(() => sync(merge.current?.a, left.text), [left.text]);
  useEffect(() => sync(merge.current?.b, right.text), [right.text]);
  useEffect(() => merge.current?.reconfigure({ collapseUnchanged: onlyChanges ? collapse : undefined }), [onlyChanges]);

  return <div ref={host} className="h-full" />;
}

/** One editor. With an original it shows the changes inline, for screens too narrow for two columns. */
export function SingleEditor({ pane, original, onlyChanges }: { pane: Pane; original?: string; onlyChanges?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<EditorView>();
  const latest = useRef(pane);
  latest.current = pane;

  useEffect(() => {
    const view = new EditorView({
      doc: latest.current.text,
      extensions: [
        ...extensions(latest.current, (t) => latest.current.onChange(t)),
        original === undefined
          ? []
          : unifiedMergeView({
              original,
              mergeControls: false,
              allowInlineDiffs: true,
              diffConfig,
              collapseUnchanged: onlyChanges ? collapse : undefined,
            }),
      ],
      parent: host.current!,
    });
    editor.current = view;
    return () => view.destroy();
  }, [original, onlyChanges]);

  useEffect(() => sync(editor.current, pane.text), [pane.text]);

  return <div ref={host} className="single h-full" />;
}
