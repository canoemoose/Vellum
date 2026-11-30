# Symbol font trial (0.2.1, part 2, D)

Can Vellum write Δ, Ω, ≥, ≤ and ≠ through the standard Symbol font, so other apps show them
instead of "?", without embedding a font? This folder makes a file to find out by eye in other
apps. Nothing in the app changes.

```bash
node spikes/symbol-font/make.mjs
```

It writes `bench-output/symbol-font/symbol-font-trial.pdf` (git-ignored): a text box, a callout
and a dimension as Vellum writes them, whose appearances switch from Helvetica to Symbol for the
five characters, and the same text box as Vellum writes it today ("?" for them) to compare. The
page says what each should read.

**Tried 30 November 2026 (Matt): the characters hold** in Acrobat, Foxit, PDF-XChange, Edge
and Vellum, before and after an edit (no Bluebeam to hand). The file's first version had two
mistakes of its own, since fixed: a red `/C` on its text boxes (a FreeText's background) and a
callout `/RD` in the wrong order. Building it into the writer is in 0.2.2 (`docs/roadmap.md`).

## What to look at (Matt)

1. Open it in Acrobat, Edge and Bluebeam: do the three show Δ, Ω, ≥, ≤ and ≠?
2. Edit the top text box in one of them (add a word): does the text keep the characters, and
   does the app redraw it sensibly? Another app redraws from `/Contents` (which holds the real
   characters) and `/DA` (Helvetica), not from Vellum's drawing.
3. Print or zoom: Symbol isn't embedded, so each app supplies its own. Are they the same shape?

## What building it into the writer would take

- The app's writer (`src-tauri/src/annot/writer.rs`, `appearance_stream`) gives every font in an
  appearance `/Encoding /WinAnsiEncoding`. Symbol must have none: its glyphs are reached
  through its own encoding (Δ is byte 0x44, ≥ is 0xB3). A font named for Symbol would skip it.
- The front end's text layout (`src/lib/markup/fonts.ts`, `pdf.ts`) would split each line into
  runs, switching to Symbol for these characters, with Symbol's widths (from its AFM) for
  wrapping and centring.
- The "?" warning (`outsideWinAnsi`) would shrink to what neither font has.
