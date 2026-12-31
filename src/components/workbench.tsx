"use client";

import dynamic from "next/dynamic";
import { useTheme } from "next-themes";
import { ArrowDown, ArrowUp, ChevronDown, Copy, FileDown, MoreHorizontal, Plus, Save, TriangleAlert, X } from "lucide-react";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  addVersion,
  createComparison,
  createExample,
  isBlank,
  nextVersionName,
  openText,
  removeVersion,
  restoreVersion,
  shownText,
  shownVersion,
  toMarkdown,
  type Comparison,
  type Side,
  type Version,
} from "@/lib/comparison";
import { summarize } from "@/lib/summary";
import { SaveVersionDialog, VersionsDialog, when } from "./dialogs";
import { MergeEditors, SingleEditor, type MergeHandle } from "./editors";
import { Heading, Item, Menu, Separator } from "./menu";
import { useLibrary, type SaveState } from "./use-library";

const Preview = dynamic(() => import("./preview"));
const WIDE = "(min-width: 900px)";

function useWide() {
  return useSyncExternalStore(
    (changed) => {
      const query = window.matchMedia(WIDE);
      query.addEventListener("change", changed);
      return () => query.removeEventListener("change", changed);
    },
    () => window.matchMedia(WIDE).matches,
    () => true,
  );
}

type View = "changes" | "left" | "right" | "preview";
/** undo returns false when it could not be carried out, which keeps the offer open. */
type Undo = { message: string; undo: () => boolean };

const SAVE_LABEL: Record<SaveState, string> = {
  new: "Stays in this browser",
  saving: "Saving…",
  saved: "Saved in this browser",
  failed: "Not saved",
};

function download(c: Comparison) {
  const url = URL.createObjectURL(new Blob([toMarkdown(c)], { type: "text/markdown" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${c.title.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "comparison"}.md`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function PaneHeader({ side, c, edit, notify }: { side: Side; c: Comparison; edit: (change: (c: Comparison) => Comparison) => void; notify: (message: string) => void }) {
  const version = shownVersion(c, side);
  const own = side === "left" ? "Pasted text" : "Draft";
  const select = (id: string | null) => edit((now) => ({ ...now, [side]: id }));
  const picker = useRef<HTMLInputElement>(null);
  const openFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      edit((now) => openText(now, side, file.name, text.replace(/\r\n?/g, "\n")));
    } catch {
      notify(`${file.name} couldn’t be read.`);
    }
  };
  const copy = () =>
    navigator.clipboard.writeText(shownText(c, side)).then(
      () => notify("Copied."),
      () => notify("The browser blocked copying. Select the text and copy it yourself."),
    );
  return (
    <div className="pane-header" data-side={side}>
      <input
        ref={picker}
        type="file"
        hidden
        accept=".md,.markdown,.mdx,.txt,text/markdown,text/plain"
        aria-label={`Open a file on the ${side === "left" ? "old" : "new"} side`}
        onChange={(e) => {
          void openFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <span className="side-mark">{side === "left" ? "Old" : "New"}</span>
      <Menu
        trigger={
          <button className="button min-w-0" aria-label={`${side === "left" ? "Old" : "New"} side shows ${version?.name ?? own}. Change`}>
            <span className="truncate" dir="auto">{version?.name ?? own}</span>
            <ChevronDown />
          </button>
        }
      >
        <Item onSelect={() => picker.current?.click()}>Open a file…</Item>
        <Separator />
        <Item checked={!version} onSelect={() => select(null)}>{own}</Item>
        <Separator />
        <Heading>{c.versions.length ? "Saved versions" : "Saved versions will appear here"}</Heading>
        {c.versions.map((v) => (
          <Item key={v.id} checked={v.id === version?.id} detail={when(v.createdAt)} onSelect={() => select(v.id)}>{v.name}</Item>
        ))}
      </Menu>
      <span className="flex-1" />
      {version && (
        <button className="button" onClick={() => edit((now) => restoreVersion(now, version.id))}>Edit as draft</button>
      )}
      <button className="button icon" aria-label={`Copy the ${side === "left" ? "old" : "new"} text`} onClick={copy}><Copy /></button>
    </div>
  );
}

export default function Workbench({ intro }: { intro: React.ReactNode }) {
  // Kept apart, so a passing notice never replaces the way back from a delete.
  const [notice, setNotice] = useState<{ message: string } | null>(null);
  const [undo, setUndo] = useState<Undo | null>(null);
  const notify = useCallback((message: string) => setNotice({ message }), []);
  const { current: c, all, state, edit, open, flush, discard, bringBack, bringVersionBack } = useLibrary(notify);
  const [view, setView] = useState<View>("changes");
  const [onlyChanges, setOnlyChanges] = useState(false);
  const [dialog, setDialog] = useState<"save" | "versions" | null>(null);
  const merge = useRef<MergeHandle | null>(null);
  const wide = useWide();
  const { theme, setTheme } = useTheme();

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 6_000);
    return () => clearTimeout(timer);
  }, [notice]);

  const askToSave = useCallback(() => {
    if (!c || dialog) return;
    const twin = c.versions.find((v) => v.text === c.draft);
    if (!c.draft.trim()) notify("The draft is empty, so there is nothing to save yet.");
    else if (!twin) setDialog("save");
    else if (flush()) notify(`This draft is already saved as ${twin.name}.`);
  }, [c, dialog, flush, notify]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === "s") {
        event.preventDefault();
        askToSave();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [askToSave]);

  const left = c ? shownText(c, "left") : "";
  const right = c ? shownText(c, "right") : "";
  const [before, after] = [useDeferredValue(left), useDeferredValue(right)];
  const summary = useMemo(() => summarize(before, after), [before, after]);

  const startBlank = () => {
    if (open(createComparison())) setView(wide ? "changes" : "left");
  };
  const deleteComparison = () => {
    const gone = discard();
    if (gone && !isBlank(gone)) setUndo({ message: `Deleted “${gone.title}”.`, undo: () => bringBack(gone) });
  };
  const deleteVersion = (version: Version) => {
    if (!c) return;
    edit((now) => removeVersion(now, version.id));
    setUndo({ message: `Deleted ${version.name}.`, undo: () => bringVersionBack(c.id, version) });
  };

  const pane = (side: Side) => ({
    text: side === "left" ? left : right,
    readOnly: !!c?.[side],
    label: side === "left" ? "Old text" : "New text",
    hint: side === "left" ? "Paste the old text here, or open a file" : "Paste or write the new text here, or open a file",
    onChange: (text: string) => edit((now) => ({ ...now, [side === "left" ? "old" : "draft"]: text })),
  });

  // Old and New are separate views only where two columns don't fit.
  const shown: View = wide && view !== "preview" ? "changes" : view;
  const views: [View, string][] = wide
    ? [["changes", "Compare"], ["preview", "Preview"]]
    : [["left", "Old"], ["right", "New"], ["changes", "Changes"], ["preview", "Preview"]];
  const headers = shown === "left" || shown === "right" ? [shown] : (["left", "right"] as const);

  return (
    <div className="shell">
      <header className="topbar">
        {/* eslint-disable-next-line @next/next/no-img-element -- a small static file needs no image optimizer */}
        <img src="/icon.png" alt="MarkDiff" width={28} height={28} />
        <div className="flex min-w-0 flex-1 items-center">
          <input
            className="title"
            aria-label="Comparison title"
            value={c?.title ?? ""}
            dir="auto"
            onChange={(e) => edit((now) => ({ ...now, title: e.target.value }))}
          />
          <Menu trigger={<button className="button icon" aria-label="Open another comparison"><ChevronDown /></button>}>
            <Item onSelect={startBlank}>New comparison</Item>
            <Item onSelect={() => open(createExample())}>Open the example</Item>
            {all.length > 0 && <Separator />}
            {all.map((other) => (
              <Item key={other.id} checked={other.id === c?.id} detail={when(other.updatedAt)} onSelect={() => other.id !== c?.id && open(other)}>
                {other.title || "Untitled comparison"}
              </Item>
            ))}
          </Menu>
        </div>
        <span className="save-state" data-state={state}>{SAVE_LABEL[state]}</span>
        <button className="button icon hidden sm:inline-flex" aria-label="New comparison" title="New comparison" onClick={startBlank}><Plus /></button>
        <button className="button primary" onClick={askToSave} disabled={!c} title="Save version (Ctrl or ⌘ S)">
          <Save /><span className="max-sm:sr-only">Save version</span>
        </button>
        <Menu align="end" trigger={<button className="button icon" aria-label="More"><MoreHorizontal /></button>}>
          <Item onSelect={() => setDialog("versions")}>Manage versions</Item>
          <Item onSelect={() => c && download(c)}>Download as Markdown</Item>
          <Item danger onSelect={deleteComparison}>Delete comparison</Item>
          <Separator />
          <Heading>Theme</Heading>
          {["system", "light", "dark"].map((name) => (
            <Item key={name} checked={theme === name} onSelect={() => setTheme(name)}>{name[0].toUpperCase() + name.slice(1)}</Item>
          ))}
          <Separator />
          <Heading>Visits are counted without cookies.<br />Your text is never sent.</Heading>
        </Menu>
      </header>

      {state === "failed" && c && (
        <div className="failure" role="alert">
          <TriangleAlert className="size-5 shrink-0" />
          <p className="flex-1">Your changes aren’t saved. This browser’s storage is full or blocked. Download the text before you close this tab.</p>
          <button className="button" onClick={() => download(c)}><FileDown />Download</button>
        </div>
      )}

      {/* Part of the built page. The script in layout.tsx hides it at once for someone with saved comparisons. */}
      {(!c || (state === "new" && c.draft !== "")) && (
        <section className={c ? "intro" : "intro first-visit"}>
          {intro}
          <button className="button primary large" onClick={startBlank} disabled={!c}>Compare your own</button>
        </section>
      )}

      <main className="bench">
        <div className="toolbar">
          <div className="segments" role="group" aria-label="View">
            {views.map(([id, label]) => (
              <button key={id} aria-pressed={shown === id} onClick={() => setView(id)}>{label}</button>
            ))}
          </div>
          <span className="flex-1" />
          {shown === "changes" && (
            <>
              <label className="check"><input type="checkbox" checked={onlyChanges} onChange={(e) => setOnlyChanges(e.target.checked)} />Hide unchanged</label>
              {wide && (
                <div className="flex">
                  <button className="button icon" aria-label="Previous change" title="Previous change" disabled={summary.same} onClick={() => merge.current?.previous()}><ArrowUp /></button>
                  <button className="button icon" aria-label="Next change" title="Next change" disabled={summary.same} onClick={() => merge.current?.next()}><ArrowDown /></button>
                </div>
              )}
            </>
          )}
        </div>

        <div className="pane-headers" data-single={headers.length === 1}>
          {c && headers.map((side) => <PaneHeader key={side} side={side} c={c} edit={edit} notify={notify} />)}
        </div>

        <div className="editors">
          {c && shown === "changes" && wide && (
            <MergeEditors key={`${c.id}:${c.left}:${c.right}`} left={pane("left")} right={pane("right")} onlyChanges={onlyChanges} handle={merge} />
          )}
          {c && shown === "changes" && !wide && (
            <SingleEditor key={`${c.id}:${c.left}:${c.right}`} pane={{ ...pane("right"), readOnly: true, label: "Changes" }} original={left} onlyChanges={onlyChanges} />
          )}
          {c && (shown === "left" || shown === "right") && <SingleEditor key={`${c.id}:${shown}:${c[shown]}`} pane={pane(shown)} />}
          {c && shown === "preview" && (
            <div className="previews">
              <Preview text={left} label="Old text, formatted" />
              <Preview text={right} label="New text, formatted" />
            </div>
          )}
        </div>

        <footer className="summary">
          {summary.same ? (
            <span>{after ? "No differences" : "Paste text or open a file on each side to compare them"}</span>
          ) : (
            <>
              <span className="added">+{summary.wordsAdded} {summary.wordsAdded === 1 ? "word" : "words"}</span>
              <span className="removed">−{summary.wordsRemoved} {summary.wordsRemoved === 1 ? "word" : "words"}</span>
              <span>{summary.lengthBefore.toLocaleString("en")} → {summary.lengthAfter.toLocaleString("en")} characters</span>
              {(summary.variablesAdded.length > 0 || summary.variablesRemoved.length > 0) && (
                <span className="flex flex-wrap items-center gap-1.5">
                  Variables
                  {summary.variablesRemoved.map((v) => <code key={v} className="removed"><span className="sr-only">removed </span>{v}</code>)}
                  {summary.variablesAdded.map((v) => <code key={v} className="added"><span className="sr-only">added </span>{v}</code>)}
                </span>
              )}
            </>
          )}
        </footer>
      </main>

      {c && dialog === "save" && (
        <SaveVersionDialog
          suggestion={nextVersionName(c)}
          onSave={(name) => {
            edit((now) => addVersion(now, name));
            if (flush()) notify("Version saved. Keep editing the draft.");
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {c && dialog === "versions" && (
        <VersionsDialog
          versions={c.versions}
          onRename={(id, name) => edit((now) => ({ ...now, versions: now.versions.map((v) => (v.id === id ? { ...v, name } : v)) }))}
          onDelete={(version) => {
            setDialog(null);
            deleteVersion(version);
          }}
          onClose={() => setDialog(null)}
        />
      )}

      <div role="status" className="toast-area">
        {notice && <div className="toast" dir="auto">{notice.message}</div>}
        {undo && (
          <div className="toast">
            <span dir="auto">{undo.message}</span>
            <button onClick={() => undo.undo() && setUndo(null)}>Undo</button>
            <button aria-label="Dismiss" onClick={() => setUndo(null)}><X className="size-4" /></button>
          </div>
        )}
      </div>
    </div>
  );
}
