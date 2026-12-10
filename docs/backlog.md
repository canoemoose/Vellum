# Backlog

Everything that isn't built or checked yet, app-wide: the one list. Where a scope or brief
already covers an item, the entry here is short and links to it, and the detail stays there.
(The markup tools' own leftovers stay in
[editing-tool-consistency-brief.md](editing-tool-consistency-brief.md), "Later: asked for
during Matt's review".) When something here is picked up, it moves into that work's brief or
scope file and comes off this list. Last checked against every doc on 26 November 2026, after
0.2.0, and read through again on 30 November 2026, at the end of 0.2.1. The order to do things in is a separate file: [roadmap.md](roadmap.md).

## Windows and layout

- **More than one window**: tabs that can be torn off into a window of their own, and dragged
  back. (Pasting markups between windows waits on this to be checked.)
- **A "slide sorter" grid layout**: every page as a thumbnail in a grid, to see and reorder
  a set. Comes with PDF editing (page operations).
- **Dual-pane comparison and diff**: two drawings (or two revisions of one) side by side,
  and a view of what changed between them.
- **A better home page** (what shows with no document open), perhaps with thumbnails of recent
  documents.
- **A panel of its own for Markups**, rather than sharing the sidebar. (The sidebar was widened
  and the list's rows laid out as lines in [edit-lock-brief.md](edit-lock-brief.md).)
- **A preferences panel** of its own, app-wide. Recorded with the markup work in
  [editing-tool-consistency-brief.md](editing-tool-consistency-brief.md), "Later: a
  preferences panel".
- **No menu bar**: the menus are sparse, and most entries are also buttons or would sit better
  in Preferences, so what's left could be one drop-down off the Vellum title and the bar's
  height would go to the document (Matt, 26 November 2026). Starts with a table of every menu
  entry and where it would go.
- **A full-screen view**: the document and nothing else. Asked for by Matt on 26 November 2026
  with the menu bar, for the same reason: more room for the document. Nothing like it exists
  yet.

## Toolbars

- **The vertical toolbar**: a right-click menu on its drag handle to force stacked mode by hand.
- **The columns layout becomes a fixed two-up** when the slide sorter arrives (0.3.0), which
  takes over showing many pages at once. The spinner once planned here, for the number of
  columns, is dropped (Matt, 26 November 2026).
- **Movable toolbars**: consider toolbars the user can move and resize. Parked for now
  (Matt, 26 November 2026).

## Navigation

- **Ctrl and the mouse wheel**: Ctrl held swaps what the wheel does, in either navigation mode:
  zooming where it scrolls, scrolling where it zooms.
- **Right-click menus**: go over them as a set. The Markups panel's has one entry (Delete),
  which reads as thin; decide what belongs on each (jump to, properties, copy) or whether a
  one-entry menu should be something else. Noted by Matt on 25 November 2026.
- ~~**Dragging the green box on the mini map is glitchy across page boundaries**: the map grows
  and shrinks as the view crosses from one page to the next, so the box jumps under the
  pointer mid-drag.~~ **Done 30 November** ([0.2.1-scope.md](0.2.1-scope.md), M1): the map
  keeps its scale for a drag and scrolls under the box at its edges. Not released.
- ~~**Moving the view in the mini map with a drawing tool out places a markup and resizes it**:
  the drag that should only move the view also reaches the tool.~~ **Done 30 November**
  ([0.2.1-scope.md](0.2.1-scope.md), M2). Not released.

## The editor's unbuilt parts

Scoped in [editing-scope.md](editing-scope.md), which covers the whole editor. None has a brief
of its own yet.

- **Page operations** (phase 8): from the thumbnail sidebar, behind the edit lock: reorder,
  rotate, delete, extract, insert from another file, merge tabs, split. Designed as a virtual
  page list, so each is instant and undoable ("3. Page operations are a virtual page list" and
  "Page operations"). Brings unlocking by dragging a thumbnail
  ([edit-lock-brief.md](edit-lock-brief.md)) and the slide sorter above.
- **Form filling** (phase 6): filling in (and perhaps saving) a PDF's form fields, through
  PDFium's form module ("Form filling"). Staying on the list (Matt, 26 November 2026): the aim
  is to be the only PDF viewer anyone needs. Listed as not there yet in the README.
- **Document signing: investigate.** Digital signatures made with a certificate (not the drawn
  signature placed today, which is a picture): showing whether a signed file's signatures are
  valid, and signing a file. Signing and password protection on save were ruled out on
  13 November because PDFium can't write either and each needs another library
  ("Decisions made"); Matt asked on 26 November 2026 for it to be looked at again, for the
  same only-viewer-needed reason.
- **OCR search on scans**: the spike is done and Matt found it fine standalone (15 November);
  nothing is in the app. Design and steps: [ocr-search-scope.md](ocr-search-scope.md).
- **PDF layers** (optional content): a Layers tab beside Bookmarks, for drawings exported from
  AutoCAD and Revit. Parked by Matt on 13 November until after markup, which is now. First
  check that PDFium can list layers and switch them: [ui-review.md](ui-review.md), at the end.
- **Delete or cover an object on the page**: "Later phases". Not started. Parked for now
  (Matt, 26 November 2026).

## Markup and measuring

- ~~**The dimension loupe shows the dimension being placed**, which covers the very targets
  you're trying to click on. The loupe should show the drawing only.~~ **Done 30 November**
  ([0.2.1-scope.md](0.2.1-scope.md), M3): the drawing only, and only while picking points.
- **Say what the next click does, in the status bar, where it isn't obvious** (Matt, 30
  November 2026). While a tool is part-way through, a short line saying what the next click
  or drag does and what Shift changes: a Length's line after its two ends ("click to place
  the dimension line; Shift: straight between the points"), an Angle's second arm, a
  callout's box after its leader, Calibrate's second point. Today it's only in the tool's
  tooltip (each kind's `say`, `markup/tools.ts` `toolHowTo`), which is out of sight while
  drawing. Only where the step is unclear, not a running commentary on every tool.
- **Object snap for dimensions**: snap to what's in the drawing (line ends, corners,
  intersections) while placing a dimension.
- **Measuring scales, round two**: the PDF's own scale (viewports), the title block and
  metadata disagreeing, clearing one page, re-reading every page, and the items below.
  Scoped in [measuring-scales-scope.md](measuring-scales-scope.md).
- **A scale for one measurement, or one area of a sheet**, for pages that hold views at
  different scales (a plan at 1:100 with details at 1:20). Today a page has one scale (each
  page's own title block, or one set by hand). A measurement already records its scale in
  its `/Measure` dictionary; scale regions within a page are the fuller answer. Phase 4 left
  them out ([editing-phase4-scope.md](editing-phase4-scope.md), "Assumed", 5).
- **The scale from a GeoTIFF or world file**: site plans and map data supplied georeferenced
  take their scale from the pixel size, for projected coordinate systems in metres or feet;
  lat/long and Web Mercator are refused. Vector map data (shapefiles) is cut. Scoped in
  [geotiff-scope.md](geotiff-scope.md), with four open questions; needs more sample files
  before building.
- **Read the drawing scale by OCR on pages with no text layer.** Scale detection reads the
  page's text, so drawings whose text was exploded to outlines on export find nothing: 64 of
  the 65 pages of the MMA Curtis Hall set, whose views are labelled 1/4" = 1'-0" and the like.
  Follows OCR coming into the app (search first: [ocr-search-scope.md](ocr-search-scope.md)).
  Curtis Hall is the test file, and with several views per sheet at different scales it's also
  the test case for a scale per measurement or area (above).
- **Save every character so other PDF apps show it.** Text in a markup is drawn with the
  standard fonts, which hold Western European characters only: Δ, Ω, ≥, ≤, ≠ and non-Latin
  scripts are drawn as "?" for every other app (Vellum shows them as typed). 0.2.0 asks before
  such a save. Not a patch fix: fonts have been left alone on purpose (Matt, 26 November
  2026), so embedding a font that has the glyphs is to be decided as one piece ([roadmap.md](roadmap.md),
  "Fonts"). First, a trial of the standard Symbol font for the engineering characters, which
  embeds nothing: if it works it can go in a patch (Matt, 26 November 2026). ~~The trial~~
  **Done 30 November**: the characters hold in Acrobat, Foxit, PDF-XChange, Edge and Vellum
  ([0.2.1-scope.md](0.2.1-scope.md), D). Building it into the save is in 0.2.2
  ([roadmap.md](roadmap.md)); what Symbol doesn't have stays with "Fonts".
  ~~Marking the text box as it's typed (a "?" on the properties bar).~~ **Done 28 November**
  ([0.2.1-scope.md](0.2.1-scope.md)), released in 0.2.1.
- **Markup on images** (photos, scans), not an image editor: the same markup tools over an
  image file. Today markups can't be saved into an image.
- **Snapping, alignment and z-order for annotations**: snap and align markups to each other,
  and bring forward or send back. Perhaps arrives with layers.
- **A count tool**: [editing-scope.md](editing-scope.md), "Measuring" ("Later: count").
- **Make unsaved markups print**, and Export include markups added since the file was opened:
  0.3.0 (Matt, 28 November 2026). The scope says printing, and Save as PDF from the print
  dialog, include them ([editing-scope.md](editing-scope.md), "4. Edit state, undo and
  saving"); they don't, because a print job carries no markups and composition reopens the
  file from disk ([review-full.md](review-full.md), 8).
  ~~Say so, and print saved markups on password-protected files.~~ **Done 28 November**, not
  yet released: Print asks "Save first?" and Export warns. Tried by Matt in the app; no
  physical printer (see "Printing on real printers").
- **Set the author in the app.** Markups carry an author (`markup/prefs.ts`) and nothing in
  the app sets one ([editing-phase2-scope.md](editing-phase2-scope.md), "Known problems and
  gaps"). Belongs with the preferences panel.
- **Edge**: a text box edited in Edge turns transparent and a callout loses its leader. Parked,
  waiting on a reference file made in Acrobat and edited in Edge
  ([editing-scope.md](editing-scope.md), "Matt's check in other apps").
- **Drag an image file onto a page as markup**:
  [editing-tool-consistency-brief.md](editing-tool-consistency-brief.md), "Not built".
- **Edit an image stamp**: deferred by Matt on 16 November, to see whether it's missed. A
  smaller version is planned in
  [stamp-library-dialogs-scope.md](stamp-library-dialogs-scope.md), step 6.
- **Smaller gaps written down in the phase scopes**, none looked at since:
  - Reading ([editing-phase1-scope.md](editing-phase1-scope.md), "Known problems"): a text
    request waits behind its worker's renders (6.3 s once, on the aerial drawing); a link into
    a rotated page may land at the wrong height; selecting by dragging doesn't scroll at the
    edge; the text cursor only appears once the page's text has loaded.
  - Foundation ([editing-phase2-scope.md](editing-phase2-scope.md), "Known problems and gaps"):
    typing with the view rotated is untried; the update banner resizes the canvas; the parse
    cost of reopening after a save.
  - Measuring ([editing-phase4-scope.md](editing-phase4-scope.md)): on `/UserUnit` pages the
    status bar's page size, the cursor coordinates and printing to scale take a unit as a
    point. No real `/UserUnit` sheet has been tried.
  - Text markups and the file's own annotations
    ([editing-phase7-scope.md](editing-phase7-scope.md), "Known gaps (7a)" and "(7b)"): a
    pasted text markup lands where it was copied from; nudging one records an empty undo step;
    quads round diagonal text are fat; other apps' notes scale with the zoom; a file changed
    by another app while open shows its old markups.
  - A dimension once vanished when its Weight slider was dragged (release build, not
    reproduced), and one file's settle times fall in two clusters for no known reason
    ([editing-scope.md](editing-scope.md), "Open on what is built").

## Speed

- **Zooming in and out in quick alternation goes stuttery** on the Xero drawing. Reported by
  Matt on 26 November 2026 (0.2.0). His guess: renders being queued and cancelled in quick
  succession. Looked into 29 November ([0.2.1-scope.md](0.2.1-scope.md), M4): the bench's new
  `--spin --alternate` finds no late frames at 1x or 2x, though nearly every landing render is
  cancelled. Not reproduced, so not fixed; it sits with the free-spin jerk in
  [speed-diagnosis-scope.md](speed-diagnosis-scope.md), whose fix (d) is Matt's call to try.
- **Keep rendered views when switching tabs**: today a tab's rendered tiles are thrown away
  when you switch away from it, so coming back renders again. Keep them, and expire a tab
  left in the background after a while instead, as Chrome and other browsers do.
- **Fastest in every scenario**: what it would take (start-up, band delivery to the webview,
  the ease, and measuring the untested scenarios), and why "fastest on big CAD drawings" is
  the defensible claim instead. Parked by Matt, 24 Nov:
  [fastest-everywhere.md](fastest-everywhere.md).
- **The agreed next fix is band delivery to the webview**, if speed work continues. The order,
  and what else is open (the zoom comparison rerun in one session on all five drawings, the
  free-spin jerk to watch, feel measures not built), are in
  [speed-diagnosis-scope.md](speed-diagnosis-scope.md), "What is open".
- **Ideas never tried**, with numbers from 8 to 10 November (parked for now, Matt,
  26 November 2026; region bands is the one to pick up first):
  [speed-handoff.md](speed-handoff.md)'s ranked list (bands that cover only the region asked
  for, idea 1a; pre-parsing the neighbouring pages; cancelling mid-strip; a shorter settle
  after a pinch; bands by object count) and [speed-ideas.md](speed-ideas.md), section 1 (a
  cache of decoded images on disk, band boundaries that adapt, a "this page will be slow"
  sign, a deadline per worker).
- **Known since v0.1 and not gone back to** ([v0.1-report.md](v0.1-report.md), section 5, and
  [v0.1-handoff/engine.md](v0.1-handoff/engine.md)): progressive paint's extra memory (150 to
  460 MB on small files), print composition holding one worker for about 20 s, an image over
  120 MP needing its whole decode in memory, the 300-page file opening 47 ms slower.

## Other

- **The eyedropper ("Pick from screen") does nothing on WebView2 158** (Matt, 10 December 2026, installed 0.2.1). `EyeDropper.open()` rejects with AbortError within 0 to 1 ms, on a fresh profile and with `--disable-field-trial-config` too, so not the November experiment fault. A known WebView2 regression since 158.0.4370.33 (157 worked): https://github.com/MicrosoftEdge/WebView2Feedback/issues/5825. Options: wait for Microsoft's fix (the runtime updates itself); meanwhile say so when it cancels in under ~50 ms rather than nothing happening; if it isn't fixed, a native picker (capture the screen, an overlay, the pixel under the click) in Rust. Decide which. **Answered 10 December (Matt):** leave it broken for now, with a warning in the 0.2.2 release notes' Known limits; revisit if Microsoft doesn't fix it.
- **The floating properties bar let a click through to the drawing once** (Matt, 10 December, seen on 9 December, steps not remembered). Not reproduced. If it happens again: which markup, which control on the bar, and what happened underneath (a markup placed, deselected, a text selection).
- **While a print area is being picked, block what isn't the page** (Matt, 9 December 2026,
  "one to think about"): Print > Pages > Area hides the print dialog so a box can be dragged,
  and meanwhile the tabs, menus and toolbars stay live. 0.2.2 made a box dragged on another
  tab refuse with a message (item 90); blocking everything but the page and the ways of
  moving round it would stop it happening at all. Not decided.
- **Printing on real printers**: every test print goes through a real Windows driver,
  Microsoft Print to PDF, and is checked to 1 pt (`tests/print_gdi.rs`, in each quality,
  vector included), but none has gone to a physical printer, and there won't be one to try
  (Matt, 30 November 2026). What that driver can't show stays untried: a printer's own
  margins (its are zero), trays, duplex, two papers of one size, and the driver's own scale
  setting. The manual layout's previews are also capped at 4096 px
  ([v0.1-handoff/print.md](v0.1-handoff/print.md)).
- **How many files to remember**: 200 today; Matt wondered about matching Recent's 10
  ([ui-polish-scope.md](ui-polish-scope.md), "Still open").
- **Bring ARCHITECTURE.md up to 0.2.0**: it lists what it doesn't yet describe (measuring,
  stamps and signatures, the edit lock, the updater, the reset).
- **Delete `spikes/annot-writer/`**: the writer moved into the app in phase 2, and
  [editing-scope.md](editing-scope.md) ("Files in play") says to delete the spike once it had.
- **An easter egg.**
- **Investigate KillerPDF** (another PDF viewer): what it does, and anything worth learning.
  Definitely wanted (Matt, 26 November 2026); on the roadmap beside 0.2.2.

## Homepage

- **A speed comparison section**: in the redesign and never built, waiting for figures taken
  in one session ([homepage-layout-brief.md](homepage-layout-brief.md), "Still to do"; the
  rerun is under Speed above).
- **"Vellum website" in the Help menu**: optional in [homepage-brief.md](homepage-brief.md),
  not built.

## Releases

- **Release candidates that update to newer release candidates.** Today an RC install is
  offered nothing until the full release. It's for people other than Matt whom he'd trust
  with a possibly broken build (Matt, 26 November 2026), not for a staged rollout. Scoped,
  nothing built:
  [rc-updates-scope.md](rc-updates-scope.md).
- **The update file's `notes` field holds placeholder text.** `latest.json` is written when the
  draft is made, before the notes exist, so it says "Replace this with what's new in this
  version, then publish." The app doesn't read the field ("What's new" opens the release page),
  so nobody sees it. Either leave the field empty in `.github/workflows/release.yml`
  (`releaseBody`) or have it say where the notes are.
- **Updating from a release candidate to the full release** hasn't been tried (0.1.4 to 0.2.0
  has, 25 November 2026).

## For Matt to check

Built and released, with no record of anyone having looked. Strike through what's done; three
weeks of daily use will have covered a lot of it.

- ~~**The document icon in Explorer**: every view size at 100% and 150%; Vellum once, not twice,
  under Open with after an update; whether an uninstall leaves stale icons
  ([document-icon-brief.md](document-icon-brief.md), "Checking it").~~ **Dropped 30 November
  (Matt)**: accepted in use.
- ~~**In Acrobat**: a signature, text markups on real text, a page rotated in the file, a
  baked-in stamp ([editing-scope.md](editing-scope.md), "Open on what is built"); and a
  dimension's saved keys and imperial `/Measure`
  ([editing-tool-consistency-brief.md](editing-tool-consistency-brief.md), "For Matt to
  check", 5).~~ **Dropped 30 November (Matt)**: the markup work is accepted in use.
- ~~**The two "For Matt to check" lists**, nine groups each: the tool consistency brief's and
  [edit-lock-brief.md](edit-lock-brief.md)'s. Neither records a result.~~ **Dropped 30
  November (Matt)**: accepted in use.
- ~~**`site/img/og.png`** (the picture a shared link shows): that it is the current design.~~
  **Done 30 November**: made with the 0.2.0-rc3 shots, 1200 x 630 PNG, 263 KB, given as a full
  URL with its size and alt text; Matt agreed it's right.
- **0.2.1, part 2: built and tested** (29 November 2026; where to click: [0.2.1-scope.md](0.2.1-scope.md),
  part 2, "For Matt to try"). ~~The mini map drag across a page break (M1) and with a drawing
  tool out (M2); the loupe without markups (M3); other tabs' unsaved markups named in Print
  (L3); a crash's markups offered back after the file changed (R1, item 131); each tab's
  recovery record (R9, item 132); and the Symbol font trial file (D).~~ **Done 30 November**
  (M1, M3 and L3 changed after he tried them, and tried again), and ~~a gradient note not
  taken as the scale (L1)~~ **Done 30 November**, on a test drawing made for it.
- ~~**0.2.2: built and tested** (9 December 2026; where to click:
  [0.2.2-scope.md](0.2.2-scope.md), "Run 1: for Matt to try"): the Symbol test file in
  other apps, and eleven quick checks of the fixes a test can't show (drags, the colour
  picker, switching apps while typing, dialogs, the print area, stamps).~~ **Done 9 December**
  (Matt); released 10 December.

## From the code reviews

The known faults are one list, [review-full.md](review-full.md): 161 numbered items, each with
where it is and how sure. It stays there, not copied here; this entry is the pointer. Items
1 to 130 are the full review of 26 November 2026 (everything the review before 0.2.0 didn't
read). Items 131 to 161 are what the review before 0.2.0 left for later, moved there from
this file on 29 November 2026.

- ~~**For a patch (items 1 to 20).**~~ **Built 28 to 29 November, released in
  0.2.1**, and tried by Matt on 28 and 30 November. What was left of 1, 4,
  8, 13 and 16 was settled in 0.2.1's part 2 (8 and 13 built; 1, 4 and 16 ruled out), and
  what couldn't be tried is dropped with its reason ([0.2.1-scope.md](0.2.1-scope.md)). They were the faults that can lose work, change a file, or give a wrong number or sheet. The worst: opening a file re-values its measurements and a save then
  rewrites them (1); a file arriving, or a tab switch, while a question, a dialog or a save is
  waiting on the tab in front (2 to 5); an opacity slider dragged back undoing later edits (6);
  unsaved markups never printing (8); "1:1,000" typed as a scale being read as 1:1 (10).
- **Carried over from the review before 0.2.0 (131 to 161)**: 12 built in 0.2.1
  (131 to 133, 135 to 143), 19 open. 0.2.2 takes eight of them (134, 147, 148, 153, 155, 157,
  158, 160); 144 wasn't shown by its tests; the other ten aren't placed in a release, and
  were reported by their reviewers and not re-read since.
- **Small ones (21 to 108)**, by area: **scoped 8 December in
  [0.2.2-scope.md](0.2.2-scope.md)**, with the carried-over items placed in 0.2.2 and the
  roadmap's tweaks. Those that can lose work, change a file or act on the wrong document are
  0.2.2; the rest 0.2.3. 27 (gradients taken as the scale)
  is built in 0.2.1.
- **Left over from 0.2.1, for 0.2.2** ([roadmap.md](roadmap.md)): what its closing review listed
  and didn't fix ([0.2.1-scope.md](0.2.1-scope.md), "What the closing review found (part 2)":
  141's inline reply, 135's Save offered on close, M2's handler without a test, M1's wheel
  zoom mid-drag, L3's warning over the sheet count), and trying 12 and 18 by hand on files
  made for them.
- **Larger, or needing a decision (69, 109 to 128, 130)**, each with a suggested release. Three
  are decisions for Matt: whether a release build should close on any panic (111), touch
  (112), and where the signing key is exposed during a build (109).
- **Ten things to try in the app**, a minute each, that settle what reading couldn't. Six were
  tried on 28 November with the 0.2.1 fixes; four are left (69, 41, 43 with 119, 130).
- Also there: pure maths with no test, dead code, and what page operations will meet in the
  thumbnail sidebar (for 0.3.0's brief).

## Look

- **Dialogs**: their styling overall is heavy, with a large header and footer each.
- **Tooltips**: their styling.
