# Vellum

Fast PDF/image viewer for CAD drawings, with markup, measuring, signatures and stamps. Tauri 2 +
Svelte 5 + TypeScript. Released: 0.2.2 (10 December 2026), from `main`.

- What isn't built or checked yet: [docs/backlog.md](docs/backlog.md), the one list. Each entry
  links to the scope that covers it. The order, release by release:
  [docs/roadmap.md](docs/roadmap.md) (shape agreed, contents a suggestion).
- Known faults: [docs/review-full.md](docs/review-full.md), the one list (161 numbered items).
  1 to 130 are the full code review of 26 November 2026; 131 to 161 are what the review before
  0.2.0 left unfixed ([docs/review-0.2.0.md](docs/review-0.2.0.md) itself has nothing
  outstanding in it: cite the numbers, not that file). Items 1 to 20, 39, 136 to 138 and part
  2's 27, 131 to 133 and 135 to 143 are fixed in 0.2.1; those struck "Built 9 December" are
  fixed in 0.2.2; the rest are not fixed. Read it before working
  in an area.
- **Next: 0.2.3**, scoped in [docs/0.2.2-scope.md](docs/0.2.2-scope.md), sections C to J (the
  review's remaining small items, the roadmap's tweaks, and Matt's additions of 9 December:
  P3 to P4, N4 to N7). Not started; P4 (the Highlighter marking text) to be decided first.
  0.2.2 (its sections A and B, and Symbol in the save) was released on 10 December 2026.
- 0.2.1 (the review's patch items and the rest of the roadmap's trust and bugs list) was
  released on 1 December 2026. Its scope is
  [docs/0.2.1-scope.md](docs/0.2.1-scope.md), parts 1 and 2; what was left over went to
  0.2.2 ([docs/roadmap.md](docs/roadmap.md)). A scope file is only complete when everything in it is built and tested, built and
  moved to the backlog's "For Matt to check", or ruled out with a reason.
- The editor's scope, built and unbuilt (page operations and form filling are the unbuilt
  phases): [docs/editing-scope.md](docs/editing-scope.md).
- How it works: [ARCHITECTURE.md](ARCHITECTURE.md) (not yet caught up with 0.2.0; it says what
  is missing).
- History, not kept up to date: the phase 0 spike ([RESULTS.md](RESULTS.md), [PLAN.md](PLAN.md),
  brief in [docs/vellum-scope-spike.md](docs/vellum-scope-spike.md)) and v0.1
  ([docs/vellum-v0.1-brief.md](docs/vellum-v0.1-brief.md), [docs/v0.1-report.md](docs/v0.1-report.md)).

Releases are built by GitHub Actions and installed copies update themselves: see Releasing below
and [docs/release-pipeline-scope.md](docs/release-pipeline-scope.md).

## Commands

- `npm test`: unit tests (Vitest). `cd src-tauri && cargo test` for the Rust side.
- `npm run check`: svelte-check / TypeScript strict.
- `npm run tauri dev`: run in development.
- `npm run tauri build -- --no-bundle`: release exe only (what the benchmarks use).
- `npm run gen:synthetic`: write the synthetic stress PDFs to `bench-output/synthetic/`.
- `npm run bench -- --runs 3 [--pdfium-threads 8] [--dpr 2] [--only name] [--exe path] [files...]`
  (PDFium is the only renderer; `--renderer pdfium` is accepted). Honours `CARGO_TARGET_DIR`.
  Zoom modes: `--flight` (zoom as a flight, timed landing to sharp), `--wheel N` (N notches
  40 ms apart, landing to sharp), `--spin --page N` (a steady wheel spin, counting long frames).
- `VELLUM_PDFIUM_TIMING=1` logs per-strip render times; `VELLUM_IMAGE_LOD=1` turns on the
  experimental image level of detail (off: it measured slower, see docs/v0.1-handoff/lod.md).
  `VELLUM_PERF_LOG=1` logs every settle-to-sharp time to perf-log.csv without the debug
  overlay (viewer-bench sets it).
  Image swaps (`pdfium_swap.rs`) are always on and log each swap and colour-profile check
  as `[swap]` lines on stderr.
- Speed work: start from [docs/speed-diagnosis-scope.md](docs/speed-diagnosis-scope.md), the
  current truth: the baseline, the comparison with other viewers and the agreed order of fixes
  (its dated log is [docs/speed-diagnosis-log.md](docs/speed-diagnosis-log.md)).
  [docs/speed-handoff.md](docs/speed-handoff.md) (8 November) is older: its numbers and order
  are superseded, but its list of ideas not yet tried, and how to measure, still stand.
- `tools/viewer-bench` (C#, `dotnet build -c Release` in that folder): times Vellum and six
  other viewers from outside by watching the screen. `ViewerBench.exe run [--apps a,b]
  [--runs 3] [--quiet 10000] files...` for cold opens, fit page and fit width, and a Ctrl+wheel
  zoom at the middle of the sheet; `--whole-sheet` for launch to the whole sheet drawn;
  `--notches [--frames] [--keep-raw] [--tolerance 2] [--quiet 2500] [--no-warm]` for single
  wheel notches, timed from the zoom finishing to sharp (`analyse <run dir> [--why]` re-checks
  saved grabs). Results in `bench-output/viewers/`. Always set `VELLUM_EXE`
  to a known build, and check the saved frames by eye before quoting a figure. It takes over
  the mouse and keyboard on the primary monitor. Traps and what is parked: the scope doc above.
- `node tools/screenshots.mjs [--only name] [--theme dark|light|both]`: homepage screenshots,
  unattended, into `bench-output/screenshots/`. Drives the release exe through WebView2's
  DevTools port with a throwaway profile (your own settings untouched) and captures with
  CaptureGraphicsWin2D (Microsoft Store). Needs `test-files/fieldwork-festival-drawing-set.pdf`,
  made by `test-files/drawing-set.mjs` (both gitignored). Windows open on screen while it runs.
- `Vellum.exe --reset settings,previews,library` (any mix, with Vellum closed): start as a new
  install would. Settings is everything remembered in the web view; previews is the stored
  page previews; library is saved signatures and stamps (can't be undone). The same three are
  under Help > About > Reset… (`src-tauri/src/reset.rs`, `src/lib/shell/reset.ts`).
- `node tools/make-symbol-markups.mjs [out.pdf]`: write `test-files/symbol-markups.pdf`, a
  text box, callout, text stamp and dimension with Greek, maths signs and arrows written in
  the standard Symbol font through the app's own spec builders and writer (cargo example
  `apply-changes`; needs cargo, so `source ~/.vellum-toolchain/env.sh` on the GNU machine).
  `node tools/make-symbol-table.mjs` regenerates `src/lib/markup/symbolFont.ts`.
- `cd src-tauri && cargo run --example protect -- <in.pdf> <out.pdf> [password]`: write a
  password-protected copy of a PDF (password "vellum" unless given), for trying the password
  dialog. `test-files/protected.pdf` is `gradient-notes.pdf` made this way.
- `node tools/make-gradient-sheet.mjs`: write `test-files/gradient-notes.pdf`, three A3 sheets
  with gradients as ratios in their notes ("RAMP 1:12"), each saying what scale Vellum should
  find (the scale reader's gradient rule, `scale.rs` `gradient_near`).
- `node tools/fetch-pdfium.mjs`: download `pdfium.dll` into `src-tauri/pdfium/`.
- `node tools/make-notices.mjs`: write `src-tauri/licenses/THIRD-PARTY-NOTICES.txt` (every
  shipped crate, front-end package and PDFium library with its licence). `tauri build` runs it;
  the installer ships it and Help > About opens it. After updating PDFium, run
  `node tools/fetch-pdfium-licences.mjs` and commit `src-tauri/licenses/pdfium/`.
- `node tools/make-crops.mjs`: re-cut the homepage feature close-ups from the screenshots in
  `site/img` (needs ffmpeg). Run after replacing a capture.
- `node tools/make-icons.mjs [--only app|document]`: rebuild the app icon set and
  `document.ico` (the icon of PDFs that open in Vellum) in `src-tauri/icons` from the SVGs in
  `src-tauri/icons/source` (rendered with headless Edge; 16 and 24 px have their own drawings).
  Edge occasionally hangs on one size: run it again.

## Releasing

A `v*` tag on `main` becomes a draft GitHub Release (`.github/workflows/release.yml`);
publishing the draft is what makes installed copies offer the update. In order:

1. `node tools/set-version.mjs 0.2.0`: writes the version to every file that carries it.
2. Commit ("Release 0.2.0") and push `main`.
3. `git tag v0.2.0`, then `git push origin v0.2.0`. The Release workflow takes about 16 minutes
   and fails at once if the tag and the version files disagree. It runs the type check and
   every test before building, so a failure there means no draft: fix it, then delete the tag
   (`git push origin :refs/tags/v0.2.0`, `git tag -d v0.2.0`) and tag again.
4. On GitHub, open the draft, write the notes ("What's new" in the app opens this page), and
   publish. Or: `gh release edit v0.2.0 --draft=false --latest --notes "..."`.
   For a feature release (0.2.0, 0.3.0), open the notes with a headline, `## Highlights: Markup,
   measuring and signatures`: the homepage's hero pill shows it beside "New in 0.2". Patch
   releases needn't repeat it; with no such line the pill shows only the version.
5. GitHub serves the previous version's update file for up to a minute after publishing, so
   wait before testing with Help > Check for updates.
6. For a feature release, bring the homepage's roadmap page (`site/roadmap.html`) up to date:
   its headline moves from Next to Recently shipped, and the next release's items move up from
   Planned. No version numbers or dates above Recently shipped (the tests check). Patch
   releases leave it alone, unless one ships something the page lists.

Notes:

- A version with a pre-release part (`0.2.0-rc1`) makes a draft marked prerelease, which is
  never offered to installed copies even if published. Use one to try the workflow. Once
  published, the homepage offers it under the download button ("Try the 0.2.0-rc1 release
  candidate") until the full release is out; a draft is never shown.
- Updates are signed. The private key and its password live only in the repository's Actions
  secrets (`TAURI_SIGNING_PRIVATE_KEY`, `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`) and Matt's
  password manager. Never commit or paste the key. The public half is in
  `src-tauri/tauri.conf.json`; changing it strands every installed copy.
- A local `npm run tauri build` builds the installer and then fails at the signing step
  without the key. Use `-- --no-bundle` for the exe.
- "Checks only (manual)" (`.github/workflows/ci.yml`: the same checks, no installer) runs only when asked:
  `gh workflow run ci.yml --ref <branch>`. Pushes don't trigger it.
- Third-party actions are pinned to commits. To update one, change the commit and the version
  comment together.
- After changing the PDFium version in `tools/fetch-pdfium.mjs`, update `SHA256` beside it
  (a mismatch prints the hash it got).

## Conventions

- Test runner: **Vitest**, because it reuses the Vite config and needs no extra setup. Tests live
  next to the code as `*.test.ts`. Navigation maths (`src/lib/view/viewMath.ts`) must stay pure and
  covered.
- UK English in UI text, docs and comments. Log/console strings ASCII only.
- **Marking finished work in a doc: strike it through.** Strike the item's own wording and
  follow it with a bold outcome and date: `~~**Ctrl+S twice isn't guarded.**~~ **Built
  28 November.**` Never a lower-case "(done)" aside inside the sentence, and never leave an
  unfinished item to be told apart only by having no mark. "Built" is committed, with tests;
  "Done" is built and tried by Matt in the app; "Answered" and "Dropped" as they read. Where
  part of an item is left, strike only the finished part and keep the rest as the entry.
- Keep the engine (`src/lib/engine`, `src/lib/render`, `src/lib/view`) free of Svelte; components
  only call into it.

## Toolchain notes

- This repo builds with the standard MSVC Rust toolchain (Tauri's documented prerequisite).
  The machine v0.1 was built on has the GNU toolchain plus a portable MinGW instead: every
  cargo or tauri command there needs `source ~/.vellum-toolchain/env.sh` first.
- A release exe copied elsewhere needs `pdfium.dll` and (GNU target) `WebView2Loader.dll`
  beside it.
- The spike was developed on a machine without MSVC Build Tools, using the GNU toolchain plus a
  portable WinLibs MinGW on PATH. That's why `crate-type` is `["rlib"]` only (the MinGW linker
  can't produce the mobile `cdylib`). Harmless on MSVC.
