# Brief: a full review of the code (26 November 2026)

**Status: written by Claude (Fable) on 26 November 2026 and run the same day, on Matt's
go-ahead to carry straight on. The record of what it found is
[review-full.md](review-full.md).** This file is the scope: what was looked at, in what order,
and what counted as a finding.

## Objective

The review before 0.2.0 ([review-0.2.0.md](review-0.2.0.md)) covered only the code that can
damage a file, lose markup, leak a signature or strand installed copies. This one reads
everything else, once, at `33f46e9` (0.2.0 plus the Ctrl+wheel fix), so that 0.3.0 is built on
code somebody has read. [roadmap.md](roadmap.md), "After 0.2.1: a full review of the code", is
where it was asked for. It was run before 0.2.1, not after: Matt's choice on the day.

## Constraints

- **Reading only.** No fixes, no changes to code or tests. The only files written are this
  brief, the record, and the backlog and roadmap entries that point to it.
- **Nothing reported twice.** The faults already listed in [backlog.md](backlog.md) ("From the
  0.2.0 review", and the "Smaller gaps written down in the phase scopes") are known; a reviewer
  who meets one says nothing unless it is worse than written. (The first of those lists has
  since moved into the record itself: [review-full.md](review-full.md), items 131 to 161.)
- **The 0.2.0 review's code is out**, except where a caller in the unreviewed part misuses it:
  `src-tauri/src/annot/`, `src-tauri/src/signature/`, `src-tauri/src/stamps.rs`,
  `clipboard.rs`, `fsutil.rs`, `update.rs`, `src/lib/updater.ts`, `src/lib/shell/save.ts`,
  `recovery.ts` and `update.ts`, `src/lib/markup/history.ts`, and the save, recovery and
  edit-lock paths in `App.svelte`.
- **A finding is read twice where it matters**: once by the reviewer, once by me. As run: every
  item for a patch and most of the rest were re-read; the remainder are marked "reported" in
  the record, which says which it is for each item.

## What counts as a finding

A finding is a fault with a way to reach it: this input or this sequence, then this wrong
result. Each one has a file and line, the trigger, what goes wrong, and how sure the reviewer
is.

It is a finding if it is one of these:

1. **Loses work or changes a file** in a way the user didn't ask for.
2. **A wrong number or a wrong sheet.** A measurement, a scale, a page size or a printed page
   that differs from what the drawing says or the screen showed. On a drawing viewer this is
   trust, the same as 1.
3. **A crash, a hang, or a state the app can't get out of** without closing the tab or the app.
4. **Shows or acts on the wrong document**: work that finishes after a tab switch, a close or a
   reopen and lands on whatever is there now.
5. **A leak that grows with use**: listeners, timers, bitmaps, object URLs, worker memory,
   cache entries that are never dropped.
6. **A security matter**: what the web view may ask the back end to do (commands, the
   capabilities file, paths taken from a document), what a hostile PDF or image could reach,
   what the build and release tools download and run.
7. **A plain bug in behaviour**: a control that does the wrong thing, a shortcut that fires in
   a text field, an off-by-one in a page range.
8. **A broken house rule** that has a cost: Svelte inside the engine (`src/lib/engine`,
   `render`, `view`), a non-ASCII log string, positional CSS or index-keyed memoisation on a
   rolling list (the user's UI rules).

It is **not** a finding if it is: style or naming; "I would have structured this differently";
a missing test with no fault behind it; a speed worry with no mechanism and no number; something
the docs already record as a decision or a known limit. Two short lists sit beside the findings
because they're useful and cheap: **pure maths with no test** (the project's own rule is that
navigation maths stays covered), and **dead code**.

## How findings are sorted

The roadmap's rule, unchanged:

- **Patch**: kinds 1 and 2, and any of 3, 4 or 6 that a user would plausibly hit. It goes out
  in the next patch, which is 0.2.1 as nothing has shipped since.
- **Tweaks**: small faults of any kind, a few lines each. The tweaks patch (0.2.2).
- **Backlog**: real but larger, or needing a decision. Listed with the release it belongs to.
- **Rejected**: reported, read again, and not a fault. Kept in the record in one line each so
  the next review doesn't find them again.

## The areas, in order

The order is the order of confirming and writing up, not of reading: the reviewers run
together. Models first, because 0.3.0 builds on the markup models and the thumbnail sidebar.
Line counts leave out tests.

| # | Area | Files | Lines |
|---|---|---|---|
| 1 | Markup model | `src/lib/markup/*.ts` except the measuring files in 2 | 4,100 |
| 2 | Measuring and the kinds | `src/lib/markup/kinds/`, `measure.ts`, `measurements.ts`, `dimension.ts`, `imperial.ts`, `src/lib/shell/scale.ts` and `pageScale.ts`, `src-tauri/src/scale.rs` | 4,300 |
| 3 | Markup tools | `src/lib/engine/markupTool.ts`, `markupDoc.ts`, `markupPainter.ts`, `textTool.ts`, `stampImages.ts`, `pageMarks.ts`, `input.ts`, `keys.ts` | 2,700 |
| 4 | Viewer engine | `src/lib/engine/viewer.ts`, `thumbnails.ts`, `search.ts`, `src/lib/view/`, `src/lib/render/` | 4,200 |
| 5 | Rendering back end | `src-tauri/src/pdfium.rs`, `pdfium_swap.rs`, `pdfium_lod.rs`, `imagedoc.rs`, `docs.rs`, `previewcache.rs`, `memory.rs` | 3,600 |
| 6 | Text and search | `src-tauri/src/text.rs`, `src/lib/text/`, `SearchField.svelte`, `SearchResults.svelte` | 1,500 |
| 7 | The shell | `src/App.svelte` (less the paths reviewed for 0.2.0), `src/lib/shell/` (less the three reviewed files), `settings.ts`, `platform.ts`, `main.ts` | 5,000 |
| 8 | The back end's shell and what the web view may ask of it | `src-tauri/src/lib.rs`, `shell.rs`, `reset.rs`, `snap.rs`, `errcode.rs`, `main.rs`, `tauri.conf.json`, `capabilities/default.json`, `Cargo.toml`, `build.rs` | 1,200 |
| 9 | Components on the canvas | `PropertiesStrip`, `NoteLayer`, `MiniMap`, `Loupe`, `TextEditor`, `MarkupsList`, `MarqueeOverlay`, `SelectionBar`, `WeightControl`, `ColourPicker`, `ColourSwatches`, `ToolPalette`, `EditLock`, `CanvasScrollbars`, `PopChoice`, `floating.ts` | 4,000 |
| 10 | Window chrome and dialogs | `TitleBar`, `Toolbar`, `MenuBar`, `MenuPopup`, `Sidebar`, `Thumbnails`, `OutlineTree`, `StatusBar`, `Dialog`, `CloseButton`, `UpdateNotice`, `DebugOverlay`, `dialogs/` | 3,500 |
| 11 | Signature and stamp dialogs | `src/lib/components/signature/`, `src/lib/signature/`, `src/lib/stamps/` (the storage and import behind them were reviewed for 0.2.0) | 4,500 |
| 12 | Printing, front end | `src/lib/components/print/`, `src/lib/print/` | 5,800 |
| 13 | Printing, back end | `src-tauri/src/print/` | 2,200 |
| 14 | Build and release tools | `tools/*.mjs`, `.github/`, `package.json`; `tools/viewer-bench/` and `src/lib/perf/bench.ts` read lightly (they ship to nobody) | 4,500 |

## How it is run

1. Baseline first: `npm test`, `npm run check` and `cargo test`, so that anything they already
   say isn't mistaken for a finding. (`cargo clippy` was meant to run too; it isn't installed
   for the toolchain on the machine used.)
2. One Opus reviewer per area, all at once. Each gets this brief, its files, the lists of
   what's known, and the instruction to read every file in its area in full and to follow a
   call out of its area when a finding depends on it.
3. I read the code behind every reported finding and mark it confirmed, plausible (the code
   allows it, the trigger needs a file or timing I can't produce by reading) or rejected.
4. The record is written in the shape of the 0.2.0 one; the backlog gets an entry per sorted
   group that links to it; the roadmap's section is marked done.

## Done when

Every area has been read by a reviewer, every finding has been read by me and sorted, and the
record, backlog and roadmap are committed. Fixing anything is separate work, started on Matt's
say-so.
