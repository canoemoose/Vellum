# Roadmap

**Status: drafted by Claude on 26 November 2026 after 0.2.0; Matt agreed the general shape the
same day and his changes are folded in** (forms stay, document signing to investigate, no menu
bar and a full-screen view, release candidates for trusted testers, loose ends rounded up into
a patch of their own, 0.2.2). The contents of each release are still a suggestion until its
brief is written. Read through and brought up to date on 30 November 2026, at the end of
0.2.1.

The public version is the homepage's roadmap page, `site/roadmap.html` ([its
brief](roadmap-page-brief.md)): features only, no version numbers or dates. Keep it in step at
each feature release (CLAUDE.md, Releasing).

The [backlog](backlog.md) is everything that isn't built, in no order. This file is the order:
what goes in which release, and why. It only names items; the detail stays in the backlog and
the scopes that points to. Every backlog item of any size is either in a release below or
under "Parked, for now". The small ones not named here are swept up when a release's brief is
written: a brief starts by going through the backlog for what belongs with it.

The reasoning behind the order:

1. **Trust before features.** Anything where a file comes out different from what the user
   saw goes first, in a patch.
2. **The only PDF viewer you need** (Matt). Nobody should have to open another app for
   something ordinary: that is why forms and signing are on the list even though they have
   nothing to do with drawings.
3. **Built for drawings.** Where two things cost the same, the one that matters to someone
   reading a CAD sheet goes first.
4. **Room for the document.** Chrome that can go, goes: fewer bars, a full-screen view.
5. **Each feature release has one headline**, as 0.2.0 had markup. It makes the release easy to
   describe and the homepage pill easy to write.
6. **Don't leave small things indefinitely.** A patch release rounds up loose ends as well as
   faults, so they don't sit behind every headline.

## 0.2.1: trust and bugs

No new features, and nothing that is only a nicety: those are 0.2.2.

**Released 1 December 2026.** In it: the review's items 1 to 20, the "?" mark as it's typed, the
"Save first?" question, the three Save faults named below, and part 2 of the scope: the
Recovery, Save and Writer faults sorted into 0.2.1, the two mini map bugs (the map now
scrolls under a dragged box), the loupe (drawing only, and only while picking points), the
gradient notes, other tabs in Print, and Calibrate dropped on a tab switch. Matt tried part 2
on 30 November; the Symbol trial passed. What couldn't be tried is dropped with its reason
(the slow saves; no physical printer, though every test print goes through a real driver).
Moved to 0.2.2 (Matt, 30 November): building Symbol into the save, five small points from the
closing review, and trying items 12 and 18 by hand. The zoom stutter was looked into and not
reproduced by the bench: no fix. Left: the release itself.

A finished entry below is struck through, with what happened after it; one that isn't struck
through isn't done. "Built" is committed, with tests; "Done" is built and tried by Matt in the
app. [0.2.1-scope.md](0.2.1-scope.md) has the detail in two parts: part 1, items 1 to 20, and
part 2, the rest, both built and tried.

**Trust**

- ~~**Say so as it's typed**~~ **Done 28 November.** When a markup has a character other apps
  will show as "?" (Δ, Ω, ≥ and anything non-Latin), the style bar now says so, and not only
  at the save as 0.2.0 does. The fix proper is a font question, and fonts have been left alone on purpose (Matt): see
  "Fonts" in 0.4.0.
- ~~**Try the standard Symbol font for those characters** (Matt).~~ **Done 30 November**; the
  trial file is made by `node spikes/symbol-font/make.mjs`. It is one of the fonts every
  PDF app already has, so using it embeds nothing and doesn't open the font question. A short
  trial first: write Δ, Ω, ≥, ≤, ≠ through it in a text box, a callout and a dimension, then
  look at the file in Acrobat, Edge and Bluebeam, and edit the box in one of them. If it
  holds up, it ships here or in the tweaks patch, whichever is open, and the warning above
  shrinks to the characters Symbol doesn't have. If it doesn't, nothing changes and it stays
  with "Fonts". **Tried 30 November (Matt): the characters hold** in Acrobat, Foxit,
  PDF-XChange, Edge and Vellum, before and after an edit (no Bluebeam to hand). Building it
  into the writer: **0.2.2** (Matt, 30 November).
- ~~**Printing with unsaved markups**: check it first.~~ **Done 28 November.** Checked: they
  don't print. Print now asks "Save first?" and Export warns; making them print is 0.3.0
  (Matt, 28 November 2026). Tried by Matt in the app on 28 November; no physical printer.
- Save faults left by the review before 0.2.0 ([review-full.md](review-full.md), 136 to 138):
  - ~~No checks that a markup's numbers are finite (138).~~ **Done 28 November.**
  - ~~Ctrl+S pressed twice isn't guarded (137).~~ **Built 28 November.** Tests only: no file
    saves slowly enough to press it twice, so trying it is dropped (Matt, 30 November).
  - ~~A `.vellum-save-*.tmp` file is left beside the drawing after a crash mid-save (136).~~
    **Built 28 November.** Tests only.
- ~~The Recovery, Save and Writer faults left by that review ([review-full.md](review-full.md),
  131 to 135 and 139 to 144), sized first.~~ **Built 29 November**: 131, 135, 139, 141, 143,
  and of the six sized, 132, 133, 140 and 142. 134 went to 0.2.2 (display only); 144 wasn't
  shown by its tests (left in the record). By rule 1, any that can lose work or change what's
  in a file belongs here and not in 0.2.2: recovery thrown away silently when the file has
  changed since (131), "Save a copy" doing nothing after a failed reopen (135), a deleted
  annotation leaving its replies behind (141), a dimension changed in another app losing its
  `/Measure` (143), text from other apps decoded in the wrong encoding (139). The other six
  (132 to 134, 140, 142, 144) were sorted once read, as above. All tried by Matt where they
  can be (131 and 132, 30 November); the rest are behind failures nobody can make on purpose.

**Reported by Matt**

- ~~**Ctrl+wheel over the toolbars zooming the whole window.**~~ **Done 26 November**
  (8b313a2).
- ~~**Zooming in and out in quick alternation goes stuttery** on the Xero drawing. Look into it;
  fix it here if the cause is what he suspects (renders queued and cancelled), else say what
  it is and schedule it.~~ **Looked into 29 November, no fix**: renders are started and
  cancelled on nearly every notch, but the bench's new alternating spin finds no late frames,
  so that isn't shown to be the cause. Scheduled with the free-spin jerk in
  [speed-diagnosis-scope.md](speed-diagnosis-scope.md); [0.2.1-scope.md](0.2.1-scope.md), M4.
- ~~**Dragging the green box on the mini map** jumps across page boundaries.~~ **Done
  30 November**: the map keeps its scale and scrolls under the box at its edges.
- ~~**Moving the view in the mini map with a drawing tool out** places a markup and resizes it.~~
  **Done 30 November.**
- ~~**The dimension loupe shows the dimension being placed**, covering what you're aiming at.~~
  **Done 30 November**: it shows the drawing only, and only while picking points.

**From the full review** (a suggestion: run on 26 November 2026, before this patch and not
after it, so its findings are here to be chosen from)

- ~~**Items 1 to 20 of [review-full.md](review-full.md).**~~ **Built 28 to 29 November**
  ([0.2.1-scope.md](0.2.1-scope.md)). Matt tried most on 28 November. Still open:
  - Not tried by hand: the two printer fixes (14, 15; no physical printer), a tab switch
    during a slow save (4) and manual layout's wait (16), all dropped 30 November (Matt: too
    fast, or no printer; left to the tests); the scale reader's thousands (12) and the masked
    image (18, ~~moved to 0.2.2~~ **Done 30 November**: Matt tried it then, 8 December); the scale reader's other change (13: am/pm, sheet numbers)
    left to its tests. ~~13's remainder (gradients) and Calibrate's dialog~~ **Done 30
    November.**
  - Left unfixed, listed in the scope: parts of 1, 4, 8, 13 and 16. ~~8 and 13~~ **built
    29 November** (part 2, L3 and L1); 1, 4 and 16 ruled out by Matt.
- ~~**"Printing with unsaved markups": fix or warn?**~~ **Answered 28 November (Matt):** ask
  and warn now, make them print in 0.3.0 (the entry under "Trust").

**Before it ships**

- ~~**Matt's check list** in the backlog ("For Matt to check"): go through it once, so what it
  turns up lands here and not in 0.3.0.~~ **Done 30 November**: the icon and the markup checks
  dropped as accepted in use, the link picture checked, and 0.2.1's own list tried. No print
  to a physical printer: there won't be one to try (Matt, 30 November). Every test print goes through Microsoft Print to PDF, a real
  driver; what only a physical printer shows (its margins, trays, duplex) stays untried.

## After 0.2.1: a full review of the code

**Done early, on 26 November 2026, before 0.2.1 (Matt's choice on the day).** The record is
[review-full.md](review-full.md) and its brief [review-full-brief.md](review-full-brief.md):
130 items; 1 to 20 and 27 are fixed in 0.2.1, the rest not yet. (The record now also holds what the
review before 0.2.0 left unfixed, as items 131 to 161.) What follows is the section as written
before it ran, kept for the reasoning.

Not a release: a piece of work whose findings feed the releases after it (Matt, 26 November
2026). The review before 0.2.0 looked only at the code that can damage a file, lose markup,
leak a signature or strand installed copies. Everything else has never been reviewed:

- the markup and measuring models, the viewer engine and the components (that review's own
  tiers 2 to 4);
- what its tiers never listed: rendering and image swaps in the back end, printing, text and
  search, the shell (tabs, settings, the window), image documents, the build and release
  tools.

It goes here because the known trust fixes shouldn't wait for it, and because 0.3.0 builds on
the markup models and the thumbnail sidebar, which are in the unreviewed part. What it finds is
sorted the same way as before: anything that can lose work or change a file goes out in a
patch at once; small things join 0.2.2; the rest goes on the backlog with a release. Its record
is a document like [review-0.2.0.md](review-0.2.0.md). It needs a brief first: the areas, the
order, and what counts as a finding.

The patch numbers aren't fixed (Matt): if the review finds something that shouldn't wait, it
goes out as the next patch and "tweaks" moves along to 0.2.3. Read "0.2.2" below as "the tweaks
patch", whatever its number ends up being.

## 0.2.2: tweaks

**Scoped 8 December 2026: [0.2.2-scope.md](0.2.2-scope.md)**, which is now the list; this
section is kept for the reasoning. Matt split it in two: **0.2.2** is the review's faults that
can lose work, change a file or act on the wrong document (the scope's section A), with Symbol
in the save (B); **0.2.3** is everything else below and the review's other small items (C to
J). The dialog and tooltip look waits for a design talk. **0.2.2 built 9 December** on the
`0.2.2` branch (the scope's "Run 1"), waiting for Matt to try it; 0.2.3 not started.

The loose ends, rounded up, with whatever small things the full review turns up. Each is small;
anything that turns out not to be goes back to the backlog.

- Text markups: a pasted one lands where it was copied from (leave them out of paste), and
  nudging one records an empty undo step.
- Selecting text by dragging doesn't scroll the view at the edge.
- **From 0.2.1** (Matt, 30 November):
  - **Build the standard Symbol font into the save** for Δ, Ω, ≥, ≤, ≠: the trial held in
    Acrobat, Foxit, PDF-XChange, Edge and Vellum ([0.2.1-scope.md](0.2.1-scope.md), D). The
    "?" warning then shrinks to the characters Symbol doesn't have.
  - The closing review's five ([0.2.1-scope.md](0.2.1-scope.md), "What the closing review
    found (part 2)"): a reply written inline in `/Annots` isn't deleted with its note (141);
    closing a tab whose file couldn't be shown again still offers Save (135); the mini map's
    press handling is tested as a rule, not wired in (M2); a wheel zoom in the middle of a
    mini map drag (M1, perhaps changed now the map scrolls); the unsaved-markups warning takes
    the place of the sheet count beside Print (L3).
  - After a failed commit, some edited annotations are drawn twice until the next save (134,
    display only).
  - Try by hand, on files made for it: a title-block scale with a dot or space for thousands
    (12) ~~and a large masked image (18)~~ (18 **Done 30 November**). Both are shown by tests.
- Left by the review before 0.2.0 (the numbers are in [review-full.md](review-full.md)):
  - Updater: a failed install says "Nothing has changed" even if the installer had started
    (153); the unsaved-markups question comes after the download, not before (155).
  - Stamps: a stamp of only `{author}` with no author prints "{AUTHOR}" (147); toggling a
    stamp's date line re-dates the main line (148).
  - Print: N-up ignores "Never enlarge small pages" (160); title-block reads aren't cancelled
    when the dialog closes (158).
  - README: "one check a day" and "sends nothing about you" slightly overstate (157).
  - Whatever else on that list proves small once looked at. What doesn't stays on the backlog.
- **Say what the next click does, in the status bar, where it isn't obvious** (Matt, 30
  November): a Length's line after its two ends, an Angle's second arm, a callout's box,
  Calibrate's second point.
- **Ctrl held swaps what the wheel does** in either navigation mode.
- **The vertical toolbar**: a right-click on its drag handle to force stacked mode.
- **The update file's placeholder notes**: a one-line change to the release workflow.
- **How many files to remember** (200, or Recent's 10): a decision, then one number.
- **The look of dialogs and tooltips**: dialogs are heavy, with a large header and footer
  each. Settled here, so the preferences panel in 0.3.0 is built in the new style.
- **Keep rendered views when switching tabs**, perhaps: here if it proves small (keep a
  tab's tiles, drop them after a while in the background), otherwise 0.3.0.
- Housekeeping: delete `spikes/annot-writer/`; bring `ARCHITECTURE.md` up to 0.2.0.
- **Investigate KillerPDF** (Matt: definitely): what it does and what's worth learning,
  written up before 0.3.0's brief so it can shape it. Reading, not building, so it rides
  alongside whichever patch is in hand.

Left out on purpose, though small: setting the author's name, which waits for the preferences
panel in 0.3.0.

## 0.3.0: Pages

Headline: **reorder, rotate, delete and merge pages.** Phase 8 of the editor. With it, a
rethink of where commands live, because page operations add a menu and that forces the
question.

- **Page operations**, from the thumbnail sidebar behind the edit lock. The design is done
  (a virtual page list) and the lock was built to guard exactly this. It needs a brief first.
- **The slide sorter** grid comes with it: the natural place to reorder a long set. It takes
  over showing many pages at once, so the columns layout becomes a fixed two-up and the
  spinner once planned for the number of columns is dropped (Matt).
- **Where commands live**, as one piece of design:
  - **A preferences panel**: a home for settings that have none (the author's name, tool
    defaults, the remembered-files count) and for the menu entries that are really settings.
  - **Right-click menus as a set**, including the new thumbnail menu.
  - **No menu bar**: with settings in Preferences and most other entries already on buttons,
    what's left fits one drop-down off the Vellum title, and the bar's height goes to the
    document. Starts with a table of every menu entry and where it would go.
  - **A full-screen view**: the document and nothing else, for reading a sheet or showing one
    on a screen in a room.
  - **"Vellum website" in the Help menu** is decided in that table, not before.
- **Release candidates that update to release candidates**, built before 0.3.0's first RC, so
  people Matt trusts with a possibly broken build can follow the RCs. 0.3.0's own RCs are the
  test, and the first time updating from an RC to the full release gets tried. The testers
  are two people Matt has named, so the scoped approach is enough: installing an RC is what
  puts a copy on the RC channel, and nothing in the app needs a switch
  ([rc-updates-scope.md](rc-updates-scope.md)).
- Built on reviewed code: the full review (above) is done before this starts.

Why this one next: it's the README's first promise, it finishes the editor's page side as
scoped, and Bluebeam and Acrobat users reach for it weekly.

## 0.4.0: Drawings

Headline: **layers, and measuring that snaps.** The release that only a drawing viewer would
make.

- **PDF layers**: a Layers tab beside Bookmarks. Start with the half-day check that PDFium can
  list and switch them; if it can't, this release changes shape, so do that check during 0.3.0.
- **Object snap for dimensions** (line ends, corners, intersections). Needs a spatial index of
  the page's paths, and its own measurement on the 74,000-path stage plan.
- **Measuring scales, round two**: the PDF's own viewport scales, and a scale for one area of a
  sheet. Curtis Hall is the test file.
- **OCR search on scans**, and with it **reading the scale by OCR**. The spike is done and Matt
  found it fine; it's wiring into the existing search.
- **A count tool**: small, same area.
- **Snapping, alignment and order for markups**: the same snapping machinery as object snap.
- **A panel of its own for Markups**: Layers adds a sidebar tab, so the sidebar is being
  rearranged anyway.
- **Fonts, as one piece, scoped first.** Vellum has deliberately not touched fonts: markup
  text uses the standard fonts every PDF app has, and nothing is embedded. That is why Δ, Ω
  and ≥ save as "?" for other apps. Decide it whole, not as a patch: which characters matter
  (engineering symbols first, other scripts after; the Symbol trial held in 0.2.1, and
  building it into the save in 0.2.2 deals with the first group), and only then whether to ship and embed a font, with what that costs (a font to
  license, subsetting, bigger files, how other apps treat the box when they edit it). It sits
  here because symbols on dimensions and notes are a drawing matter.

## 0.5.0: The only viewer you need

Headline: **fill in forms and sign documents.**

- **Form filling** (phase 6 of the editor), through PDFium's form module.
- **Document signing: investigate first.** The term is a *digital signature* (also
  "certificate signing"): the file is signed with a certificate so anyone can check who signed
  it and that it hasn't changed since. That's different from the drawn signature Vellum places
  today, which is a picture. Two halves, to look at separately:
  - *Showing* whether a signed file's signatures are valid. Reading only; likely the smaller
    half, and useful on its own.
  - *Signing* a file. Ruled out on 13 November because PDFium can't write one and it needs
    another library ([editing-scope.md](editing-scope.md), "Decisions made"). The investigation
    is whether a Rust library can do it with certificates from the Windows store, and what
    Acrobat then says about the result.
- **Password protection on save** was ruled out in the same line for the same reason. Look at
  it in the same investigation: it's the other thing people open Acrobat for.
- **Markup on images**: Vellum opens images, so marking one up shouldn't need another app.
  With it, **dragging an image file onto a page** to place it as markup.
- **A better home page**, with thumbnails of recent files.

## 0.6.0: Compare

Headline: **two revisions side by side, and what changed.** The other thing drawing people ask
for, and nothing free does it well. Not scoped at all yet.

## 0.7.0: Windows

Headline: **tabs that tear off into their own window**, and move between windows (Matt, 8
December 2026). Large and touches everything, which is
why it's last; comparison covers much of the need before it.

These two are far enough off that the order is a guess. They are here so that they have a
place.

## Speed

Not a release of its own. 0.2.0 is fast where it's used, and Matt parked "fastest everywhere"
on 24 November. Specific complaints go into the next patch (the zoom stutter was looked into
in 0.2.1 and not reproduced by the bench; it waits with the free-spin jerk in the speed scope,
whose fix (d) is Matt's call to try). If
the wider work is picked up again the order is already agreed in
[speed-diagnosis-scope.md](speed-diagnosis-scope.md): the one-session rerun, then band delivery
to the webview. Do the rerun before the homepage gets a speed comparison section, which waits
on it and has no release of its own.

The problems known since v0.1 (progressive paint's extra memory, print composition holding a
worker, very large images) have no release either: they are fixed when they show up in use,
which so far they haven't.

## Parked, for now

On the backlog, deliberately in no release (Matt, 26 November 2026). Not cut: they come back
when something makes them matter.

- **Movable toolbars.** The toolbar already docks to a side, and with the menu bar gone there
  is less to arrange.
- **Delete or cover an object on the page.** That's editing the drawing, not marking it up, and
  a filled rectangle covers most of the need.
- **Most of the untried speed ideas** in the 8 November lists. Region bands (idea 1a) is the
  one to pick up first if speed work resumes.
- **"Fastest everywhere"** (see Speed, above): parked by Matt on 24 November.
- **Markups edited in Edge** (a text box turns transparent, a callout loses its leader):
  parked since 13 November, waiting on a reference file made in Acrobat and edited in Edge.
- **Editing an image stamp**: deferred by Matt on 16 November, to see whether it's missed.

The easter egg isn't parked. It just doesn't get announced.
