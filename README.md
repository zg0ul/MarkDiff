# MarkDiff

Compare two versions of any Markdown file and see what changed as you type.

![MarkDiff showing two versions of a README side by side](docs/markdiff.png)

READMEs, notes, documentation and prompts are mostly prose, so a small edit is hard to spot in a comparison made for code. MarkDiff marks the exact words that changed and keeps the versions worth going back to. I built the first version for my own prompt engineering work, and it works the same for any Markdown or plain text.

## What it does

- **Compares while you edit.** Both sides are editors, and whole changed words are marked as you type.
- **Opens files.** Pick a `.md` or `.txt` file for either side, or paste the text.
- **Keeps named versions.** Compare any two, or continue from an old one. A draft you haven't saved is kept as a version first.
- **Sums up the changes:** words added and removed, and length. If the text is a template, also variables such as `{{language}}` that appeared or went missing.
- **Works on a phone,** with the changes in one column.
- **Handles right-to-left text** line by line, such as Arabic.
- **Keeps your text private.** There is no account, and text is stored only in your browser. The live site counts visits without cookies using [Insights](https://github.com/zg0ul/insights), which never receives your text or the links in it.

## Why version 1 was rewritten

The first version tied each document to a browser tab. That caused three ways to lose work:

| Problem | Now |
| --- | --- |
| Drafts were deleted after 24 hours without use, even in a tab that was still open. | Nothing expires. Only you delete, and there is an undo. |
| A duplicated tab shared the same ID, so the two tabs overwrote each other. | Open tabs follow each other. If two save at the same moment, the second is stored as a copy. |
| When the browser's storage was full, saving failed and the page still said "Saved". | The page says so, offers a download and won't open another document until the text is safe. |

Each comparison now has its own ID and a revision that changes on every save. A save first checks that the stored revision is the one it started from. The rules are in [`library.ts`](src/lib/library.ts) and its tests.

[How MarkDiff keeps both drafts when two tabs save at once](https://zg0ul.com/projects/markdiff)

## Limits

- Text lives in one browser. Clearing site data deletes it, and nothing syncs between devices. Use **Download as Markdown** for a copy.
- Browsers allow a site about 5 MB, which is hundreds of ordinary documents.
- Drafts from the first version are not imported. They are left untouched in the browser.

## Run it

Needs Node 24. The browser tests use an installed Chrome.

```bash
npm ci
npm run dev     # http://localhost:3000
npm run check   # lint, unit tests, build and browser tests
```

`npm run build` writes a static site to `out/`. To serve it the way production does:

```bash
docker build -t markdiff . && docker run --rm -p 127.0.0.1:3000:3000 markdiff
```

Built with Next.js, TypeScript, CodeMirror and Tailwind CSS.
