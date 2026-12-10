# The full review (26 November 2026)

Everything the review before 0.2.0 didn't read ([review-0.2.0.md](review-0.2.0.md)), read once
at `33f46e9` (0.2.0 plus the Ctrl+wheel fix). Scope, areas and what counted as a finding:
[review-full-brief.md](review-full-brief.md). **Fixed in 0.2.1 (built 28 to 30 November 2026, released
1 December): items 1 to 20 (the Patch table's last column), 27, and of
those carried over, 131 to 133 and 135 to 143. **Fixed in 0.2.2 (built 9 December, released 10 December): 21 to 23, 25, 28, 31, 35, 36, 38, 39 (in 0.2.1, found later), 46, 47, 59, 60, 64 to 68, 74, 81, 84, 90, 103, 145, 147 to 149, 152, and the rest of 135 and 141.** Nothing else has been fixed: the rest is the
list.**
Comments in the code may point here by item number once fixes go in, so the numbers stay.

**This is the one list of known faults.** What the review before 0.2.0 left unfixed is here
too, as items 131 to 161 ("Carried over from the review before 0.2.0"), moved from the backlog
on 29 November 2026.

How it was reviewed: fourteen Opus reviewers, one per area, each reading every file in its area
in full; then every finding sorted by Claude (Fable), who re-read the code behind most of them.
The last column says which:

- **confirmed**: I read the code path and it does what the row says.
- **plausible**: I read the code and it allows it, but the result needs a file, a printer or a
  timing that reading can't produce. Several are quick to try: see "To try in the app".
- **reported**: the reviewer's reading only. Not re-read by me.

Nothing was run in the app, and nothing was printed. Baseline before the review: 1,319
front-end tests pass, the type check is clean, the Rust tests pass. `cargo clippy` was not run
(not installed for the toolchain on this machine).

Counts: 130 items. 20 for a patch, 87 small ones for the tweaks patch, 22 for the backlog, 1 rejected. (Numbers 69 and 130 sit in the backlog table; 129 is the rejected one.) Plus 31 carried over from the review before 0.2.0 (131 to 161), 13 of them built: 161 in all.

## Patch: can lose work, change a file, or give a wrong number or sheet

Sorted by how bad and how likely. Items 2 to 5 are one fault seen four ways: the shell lets a
file arrive, or a tab change, while something is waiting on the tab that was in front.

The last column is the fix, in 0.2.1
([0.2.1-scope.md](0.2.1-scope.md)). Three of the fixes (2 to 5, 8 and 13) were themselves
corrected in `e942f75` after a second read: that file's "What the review after the run found".
A row whose title is struck through is fixed; every row from 21 on is not. Each row gives its
commit,
then **shown** (a test that failed before the fix passes after it), **tests only** (fixed and
tested, but the test is of new code that couldn't fail before, or covers only part, and it was
never seen to fail in the app), or **untried** (needs a printer). **Tried**: Matt saw it work in the app (28 November); the
rest wasn't tried.

| # | What | Where | Sure? | 0.2.1 |
|---|---|---|---|---|
| 1 | ~~**Opening a file re-values its measurements, marks them changed, and the next save rewrites them.**~~ The re-value effect runs on open and rewrites any measurement whose stored scale isn't the page's, with a new modified date. Changed-ness is compared as JSON, so the tab goes dirty, the annotation is lifted, and a save writes Vellum's version (new `/M`, `/Contents`, `/Measure`) whatever the edit lock says. Three ways in: (a) another app's line dimension, which is read with no scale at all (`FileAnnot.measured` is read from the file and never used); (b) Vellum's own measurements at a scale set by hand, opened where that scale isn't remembered (another machine, a moved or renamed file) and the title block gives none: they drop to paper values with no notice, because the first pass skips it; (c) a page after the first takes page 1's scale while its own is still being read. | `App.svelte:660-683`, `measurements.ts:127-138`, `fileAnnots.ts:311-318`, `markupDoc.ts:149-156` | confirmed (mechanism); not run | `650b651` and `1470ddf`, shown; tried |
| 2 | ~~**A file arriving during "Unsaved markups: Save?" saves the wrong tab and closes the right one unsaved.**~~ `settleTab` asks, then Save runs `saveActive()`, which saves whichever tab is active by then. A PDF double-clicked in Explorer or dropped on the window meanwhile becomes the active tab; it's clean, so the save "succeeds" and the original tab closes with its markups unsaved. Only a recovery record, if one was written, has them. | `App.svelte:1449-1459`, `1287`, drop handler `2654-2667` (checks only Print), forwarded files `2689` | confirmed | `39fabf4` and `0b61972`, tests only; tried |
| 3 | ~~**A background tab's password dialog opens its file into the viewer the visible tab is using.**~~ Drop two PDFs, the first protected: the dialog stays up while the second opens and becomes active. Submitting the password calls `load()` for the first tab, which has no check that it is the active one: it closes the visible tab's document, draws the protected file under the other tab's name, and attaches the visible tab's markups to it. Ctrl+S then writes that tab's markups using page frames from the wrong document. Both tabs are stuck until closed. | `App.svelte:1808-1855`, `1757-1768`, `3087-3091` | confirmed | `39fabf4`, tests only; tried |
| 4 | ~~**Switching tabs while a save reopens the file leaves the saved tab broken and holding the other tab's document.**~~ `Viewer.reopen` returns quietly when the document changed under it; `writeSave` carries on and `readingFollowsAfterReopen` gives tab A tab B's `DocInfo`. A is blank until closed, Print lists A with B's pages. If the reopen fails after the switch, the error lands on whichever tab is in front. The file itself is saved correctly. The window is as long as the reopen, so seconds on a heavy drawing. | `viewer.ts:1114-1150`, `App.svelte:1351-1356`, `1396-1402` | confirmed (mechanism); needs a slow save | `39fabf4` and `0b61972`, shown; tried through 2 only. If a reopen were still overtaken, the tab would keep a view of the closed document: left, as nothing reaches it now that tab switches and closes wait for a save (Matt, 29 November) |
| 5 | ~~**A file arriving while a dialog is open switches the document underneath it.**~~ Drawing scale open for A, B arrives: the dialog now names B, still holds A's ratio, and Set scale writes it onto B. Export and Properties flip too. If the new file asks for a password or offers recovery, that question is drawn under the open dialog and takes the keyboard. | `App.svelte:2665`, `2689`, `3097-3135`, `ScaleDialog.svelte:42-44` | confirmed (drop handler and bindings) | `39fabf4`, tests only; tried |
| 6 | ~~**An opacity slider dragged away and back leaves a stale preview that later undoes other edits.**~~ The browser sends no `change` when a range input ends where it began, so the final `restyle` never arrives and `previewBase` stays set. The next style change does `history.replace(rebase(previewBase, ...))`: every markup goes back to how it was at the abandoned drag (moves undone, deleted markups back), with no undo step for it. Dragging back to the start is the natural "never mind". The weight slider already guards this; the two opacity sliders don't. | `PropertiesStrip.svelte:540-555`, `markupTool.ts:492-516`, guard to copy: `WeightControl.svelte:64-73` | confirmed (mechanism); relies on the browser rule the weight slider's own comment records | `865cbbb`, shown; tried |
| 7 | ~~**Shift-resizing a pen or highlighter dot turns its points into NaN.**~~ A click without moving makes a one-point stroke, whose box has no size. `dragBox` with Shift divides by it: ratio 0, then `Infinity * 0`. The minimum-size checks don't catch NaN. This is a source for the backlog's "a NaN would block every save with an obscure error; no source found". | `shape.ts:126-146`, `kinds/ink.ts:51-55`, `kinds/highlighter.ts:58-62` | confirmed (arithmetic) | `a88faa7`, shown; tried |
| 8 | ~~**Unsaved markups never print, never reach Save as PDF, and aren't in Export pages as images. Nothing says so.**~~ This answers the roadmap's "check it first". A print job carries a document id, a page and a path; composition reopens the file from disk and flattens only what is saved in it. Export renders through PDFium only, so it also leaves out markups saved *this session* (they're hidden in PDFium so the overlay can draw them) until the file is reopened. And when the private reopen fails, which is every password-protected file, composition falls back to the viewer's handle and skips flattening: saved markups don't print either. | `print/model/job.ts:64-65`, `App.svelte:2044-2058`, `compose.rs:226-232`, `263`, `exportPages.ts:64` | confirmed | `78dc8c6` and `ee1c22c`, shown (Export: warns only, see the scope); tried. Other tabs in the print (manual layout): named beside Print when their placed pages have unsaved markups, `a47da1c` (0.2.1 scope, L3), tests only, untried |
| 9 | ~~**Save as PDF from the print dialog can write over the open drawing, and writes in place.**~~ No check that the chosen file isn't one that's open (Save a copy has that check), and the back end uses a plain write: no temporary file, no rename, so a failure part way leaves neither file. | `PrintDialog.svelte:391-412`, `print/mod.rs:196`; the guard to copy: `App.svelte:1424` | confirmed | `40c3323`, tests only; tried |
| 10 | ~~**A thousands comma is read as a decimal point.**~~ In Drawing scale, "1:1,000" is set as 1:1 and "1:2,500" as 1:2.5, with no error. In Calibrate, "4,200" is 4.2 mm. The title-block reader in Rust already treats a comma before exactly three digits as thousands; the two typed fields don't. | `shell/scale.ts:82`, `markup/measure.ts:309` | confirmed | `df8c00e` and `1f6f8a4`, shown; tried |
| 11 | ~~**Calibrate defaults to "Every page".**~~ On a set whose sheets have their own title-block scales, calibrating one sheet makes that ratio the document's hand-set scale, which beats every title block, and wipes the per-page scales. Measurements on the other sheets are re-valued. Drawing scale ticks "This page only" in that case (though not on page 1); Calibrate never does. | `CalibrateDialog.svelte:26`, `App.svelte:631-637`, `pageScale.ts:43`, `ScaleDialog.svelte:36-39` | confirmed | `72e1425`, tests only; tried |
| 12 | ~~**Title-block scales with a dot or a space for thousands are read 1,000 times too large.**~~ "M 1:5.000" is adopted as 1:5; "1:5 000" stops at the space. Rare on UK sheets, normal on German and French ones. | `scale.rs:189-214` | confirmed (the parse) | `e3c9f8d`, shown |
| 13 | ~~**Things that look like a scale get adopted as one.**~~ "SHEET 1/10" beside "SCALE 1:100" ranks first, so the page becomes 1:10. A plot stamp's "1:45 PM" and a note's "RAMP 1:12" are taken when the real scale is "AS SHOWN" or isn't text. Nothing rejects am/pm, "sheet", "page" or "of". | `scale.rs:218-224`, `425-450`, `shell/scale.ts:66-74` | confirmed (no such checks exist); ranking as reported | `27dfcc5` and `e942f75` ("of" only after a number, so "SCALE OF 1:100" is still read), shown (sheet counts and times). "RAMP 1:12" taken when the real scale is "AS SHOWN": `821d509` with item 27, shown |
| 14 | ~~**The paper you chose can be swapped for another of the same size.**~~ Sending a job matches each sheet to the first paper in the driver's list within 2 mm, and uses the chosen paper only when nothing matches. With "A3" and "A3 (borderless)", or a roll and a sheet of the same size, the job goes out on the first: other margins than the preview showed, other tray. | `gdi.rs:487-492`, `job.rs:282-294` | confirmed (code); depends on the driver | `467fecb`, untried |
| 15 | ~~**A scale left in the printer's settings is never reset.**~~ If the driver's default, or Properties, carries "50% of normal size", a 1:100 sheet prints at 1:200. `dmScale` appears nowhere in the print code. | `gdi.rs:440-470` | plausible; needs a driver | `55d62da`, untried |
| 16 | ~~**Manual layout doesn't wait for title-block reads.**~~ Auto mode holds Print until each page's scale is read (the 0.2.0 fix); manual mode returns 0 pending. A page placed and sized at 1:100 before its own block is read is sized from page 1's scale and labelled 1:100. | `PrintDialog.svelte:149-153`, `manual.ts:135-144` | confirmed | `5c3ee0a`, tests only (waits; a page placed early keeps its size, left so on purpose: Matt, 29 November); labels tried |
| 17 | ~~**Export pages as images fails when the folder or file name has a character outside ASCII.**~~ The path travels in an HTTP header: the browser refuses anything above U+00FF, and the back end's `to_str()` refuses anything above ASCII. "Site plan – Rev C.pdf" (en dash) or a folder under `C:\Users\Zoë` is enough. Not a trust fault, but an ordinary command that doesn't work. | `lib.rs:174-180`, `platform.ts:45` | plausible; ten seconds to try | `2a729ba`, tests only; tried |
| 18 | ~~**A swapped image loses its soft mask.**~~ The only transparency check asks PDFium about the graphics state, not the image's own `/SMask` or `/Mask`, and the replacement bitmap has no alpha: a large masked image (a raster underlay with transparency) is drawn as an opaque block over the linework. Display only; a swap can never reach a saved file (see "Checked and fine"). | `pdfium_swap.rs:99`, `497`, `660-668` | plausible; needs a masked image over 60 MB decoded | `83986f0`, shown (the swap did drop the mask) |
| 19 | ~~**Text that saves as "?" without the warning.**~~ A text stamp's filled-in fields (an author "Dvořák", a Greek file name) are never checked, because a stamp writes no `/Contents` for the warning to read. Pasted tabs and thin spaces become "?" too, and the check skips all white space. Belongs with 0.2.1's "say so as it's typed". | `stamps.ts:123-154`, `shell/save.ts` `winAnsiWarning`, `fonts.ts:144-151` | confirmed | `ea0c384`, shown; tried |
| 20 | ~~**With the file unlocked, a click or a drag rewrites another app's annotation that wasn't changed.**~~ A press and release on a grip, without moving, commits a step that touches the markup; so does dragging a selection that includes a text markup (which doesn't move). Either makes the file's annotation "changed", so the save replaces its appearance with Vellum's. Locked files are safe. | `markupTool.ts:599-611`, `694-702`, `742-748` | confirmed (grip); reported (text markup in a drag) | `eaf6dd6`, shown; tried |

## To try in the app

Each takes a minute and settles a "plausible" above, or a visible one below.

- ~~**1**: open a PDF with Bluebeam or Acrobat dimensions and close it. Does Vellum ask to save?~~
- ~~**17**: export a page of a file with an en dash or an accent in its name.~~
- ~~**3**: drop two PDFs at once, the first password-protected, and type the password.~~
- ~~**2**: with "Unsaved markups" showing, double-click another PDF in Explorer, then press Save.~~
- ~~**6**: drag Line opacity down and back to where it was, move the markup, then click a colour.~~
- ~~**7**: click once with the Pen, select the dot, Shift-drag a corner.~~
  **Done 28 November** (1, 2, 3, 6, 7, 17), on the fixes in the `0.2.1` branch
  ([0.2.1-scope.md](0.2.1-scope.md), "Tried in the app").
- **69**: open about 25 files at once: can you reach the last tabs?
- **41**: at Fit page, switch tabs, maximise, switch back.
- **43**, **119**: move the window between monitors at different scaling: blurry?
- **130**: minimise and restore at Fit page.

## Tweaks: small faults

A few lines each. Any that turns out not to be small goes to the backlog.

### Markup model and measuring

| # | What | Where | Sure? |
|---|---|---|---|
| 21 | ~~A callout's filled or dot end saves with the background's opacity, not the line's: one `/GS0` serves the whole markup and the last value wins.~~ **Built 9 December** on the `0.2.2` branch, `cd1adf8` ([0.2.2-scope.md](0.2.2-scope.md), A). | `pdf.ts:127-132` | confirmed |
| 22 | ~~Vellum's own italic and bold-italic font names (`/HeOb`, `/TiBI`, `/CoOb`) are misread when a box is read back from its keys (after another app changed it); editing it then rewrites the wrong face.~~ **Built 9 December** on the `0.2.2` branch, `66f8259` ([0.2.2-scope.md](0.2.2-scope.md), A). | `fileAnnots.ts:170-178` | confirmed (the regexes) |
| 23 | ~~A Vellum text box grows 1 to 2 pt a side each time it is read back from its keys: it writes no `/RD`, so the padded `/Rect` is taken as the box.~~ **Built 9 December** on the `0.2.2` branch, `cd9b448` ([0.2.2-scope.md](0.2.2-scope.md), A). | `kinds/text.ts:38`, `fileAnnots.ts:267` | reported |
| 24 | A text box drops leading spaces when drawn and saved ("  - item"). | `fonts.ts:176-180` | confirmed |
| 25 | ~~A small area saved with Auto units reads "0.00 sq m" in other apps: `/Measure` is written in m² whatever unit the label uses.~~ **Built 9 December** on the `0.2.2` branch, `f84901a` ([0.2.2-scope.md](0.2.2-scope.md), A). | `kinds/measureArea.ts:87` | plausible |
| 26 | A level or upright dimension jumps to the mirror side when one end is dragged past the other. | `kinds/measureLength.ts:317-323` | plausible |
| 27 | ~~Gradients in notes ("FALL 1:40") can be taken as the scale (the rest of 13).~~ **Built 29 November**, `821d509`, on the `0.2.1` branch (0.2.1 scope, L1): a ratio next to "ramp", "fall", "slope", "gradient", "pitch" and the like is not a scale; a labelled scale keeps a gradient word after it (`13f47ed`). Shown. | `scale.rs` `gradient_near` | confirmed |

### Markup tools

| # | What | Where | Sure? |
|---|---|---|---|
| 28 | ~~Switching to another app ends the typing in a text box or note; a new empty box disappears; back in Vellum, Backspace deletes the whole box and Ctrl+V pastes onto the page.~~ **Built 9 December** on the `0.2.2` branch, `e163f5b` ([0.2.2-scope.md](0.2.2-scope.md), A). | `TextEditor.svelte:67`, `NoteLayer.svelte:245` | plausible |
| 29 | Every new text box or callout leaves a doubled undo state: the second Ctrl+Z does nothing. | `markupTool.ts:1015-1018`, `1212-1227` | confirmed |
| 30 | Ctrl+S, Ctrl+P, Ctrl+W and F1 do nothing while typing in a text box (every keydown is stopped). Other fields let them through. | `TextEditor.svelte:68` | confirmed |
| 31 | ~~Keys pressed during a drag aren't held off: Ctrl+Z is silently cancelled by the next move, Delete is undone, Ctrl+Tab drops the gesture with no undo step.~~ **Built 9 December** on the `0.2.2` branch, `660a6a7` ([0.2.2-scope.md](0.2.2-scope.md), A). | `App.svelte:2354-2413`, `markupTool.ts:134-142` | reported |
| 32 | Ctrl+C copies nothing when a highlight is selected and so is the text under it. | `App.svelte:2361`, `markupTool.ts:349` | confirmed |
| 33 | Arrow-key nudge goes the wrong way on a turned view when the middle of the view is in the gap between pages. | `markupTool.ts:524-529` | confirmed |
| 34 | More than 24 different pictures on screen at once (stamps, signatures, photos): decode, evict, repaint, for ever. | `stampImages.ts:10`, `31-36` | plausible |
| 35 | ~~Paste works out its target before the clipboard read returns; a tab switch in between pastes into the new tab at the old tab's page.~~ **Built 9 December** on the `0.2.2` branch, `39e91ea` ([0.2.2-scope.md](0.2.2-scope.md), A). | `markupTool.ts:442-470` | reported |
| 36 | ~~Crop grips keep working after the file is locked again.~~ **Built 9 December** on the `0.2.2` branch, `d95039c` ([0.2.2-scope.md](0.2.2-scope.md), A). | `markupTool.ts:588-595` | confirmed |
| 37 | Thumbnails and the mini map can keep a grey box where a picture is, until some markup changes. | `stampImages.ts:15-20`, `Thumbnails.svelte:76-82` | reported |
| 38 | ~~Highlight or copy across many pages reads the document that is active when each wait ends: a tab switch part way marks up, or copies from, the other drawing.~~ **Built 9 December** on the `0.2.2` branch, `7050f1f` ([0.2.2-scope.md](0.2.2-scope.md), A). | `textTool.ts:365-415`, `App.svelte:1231-1241` | plausible |
| 39 | ~~A click on a grip without moving records an empty undo step and marks the file changed (the harmless half of 20).~~ **Built 28 November** with item 20 (`eaf6dd6`), found 8 December. | `markupTool.ts:742-748` | confirmed |

### Viewer engine

| # | What | Where | Sure? |
|---|---|---|---|
| 40 | Every save blanks the sheet until it renders again: `reopen` clears tiles and previews, though its own comment, ARCHITECTURE.md and the phase 2 scope say they're kept. | `viewer.ts:1118` | confirmed |
| 41 | A tab at Fit page doesn't refit when the window or sidebar changed size while it was in the background, and later resizes don't refit it either. | `viewer.ts:616-646` | confirmed |
| 42 | An out-of-date page preview survives a tab switch and is then treated as current: an annotation shows in its old place under the tiles, in thumbnails and in the mini map until the next save. | `viewer.ts:575-590`, `689` | reported |
| 43 | Moving the window to a monitor at another scaling may leave the canvas at the old pixel ratio (it's only read on a resize). | `viewer.ts:771-805` | reported |
| 44 | A PDF with no pages throws from page navigation, and with a remembered rotation its tab stays "loading". | `viewer.ts:1051-1056` | confirmed (code); needs such a file |
| 45 | A preview render aborted because an annotation changed can still be installed. Same lasting effect as 42. | `viewer.ts:1603-1612` | reported |

### Rendering back end

| # | What | Where | Sure? |
|---|---|---|---|
| 46 | ~~Opening an image has no decode limit: a crafted header, or a real 1200 dpi A0 scan, fails an allocation and closes the app with every tab, instead of showing "couldn't open".~~ **Built 9 December** on the `0.2.2` branch, `a1db82b` ([0.2.2-scope.md](0.2.2-scope.md), A). | `imagedoc.rs:73` | confirmed |
| 47 | ~~A crafted JPEG inside a PDF allocates for its header's size before the size check runs.~~ **Built 9 December** on the `0.2.2` branch, `4b32935` ([0.2.2-scope.md](0.2.2-scope.md), A). | `pdfium_swap.rs:742-744` | confirmed (the order) |
| 48 | Previews of password-protected PDFs are stored on disk unencrypted. | `docs.rs:129`, `previewcache.rs:100` | confirmed |
| 49 | A failure starting PDFium (TEMP full, antivirus holding the DLL copy) is remembered for the life of the process: every later open fails until restart. | `pdfium.rs:303-312` | confirmed |
| 50 | Bookmarks and link targets land at the wrong height on pages whose crop box doesn't start at 0, as well as the known rotated case. Both use page height minus y. | `pdfium.rs:835-842`, `text.rs:223-228` | confirmed (code) |
| 51 | Our own JPEG decode for a swap ignores `/Decode` and `/ColorTransform`: an inverted grey scan would show inverted. | `pdfium_swap.rs:147-156` | reported |
| 52 | A failed open after the swap set-up leaks the document handle and keeps the file open. | `pdfium.rs:1171-1185` | confirmed |
| 53 | Two stores of the same preview at once share a temporary file name. | `previewcache.rs:110` | confirmed |

### Text and search

| # | What | Where | Sure? |
|---|---|---|---|
| 54 | The current search hit jumps to another hit while the search is still running: it's kept as an index, and earlier pages' hits are inserted in front. `HitList.indexOf` exists for this and nothing calls it. | `searchModel.ts:57-59`, `search.ts:81-96` | confirmed |
| 55 | Saving clears the search: the reopen has a new document id and the session is forgotten, not moved. | `App.svelte:1396-1401` | confirmed |
| 56 | The results list scrolls back to the current row every 100 ms while a search runs. | `SearchResults.svelte:43-47` | confirmed |
| 57 | A text layer that arrives after its document closed is kept for good (a few MB each time). | `textTool.ts:109-116` | confirmed |
| 58 | Copy across three or more pages skips the control-character clean-up on the middle pages. | `textTool.ts:372-376` | reported |

### The shell and the back end's shell

| # | What | Where | Sure? |
|---|---|---|---|
| 59 | ~~The password, Signatures, Manage stamps and Calibrate dialogs don't count as modal: once focus leaves the box (a click on the scrim, or the password field going busy), Delete, Ctrl+Z and Ctrl+Tab act on the drawing behind. After a second wrong password the field isn't re-selected, so that's when it happens.~~ **Built 9 December** on the `0.2.2` branch, `478b92b` ([0.2.2-scope.md](0.2.2-scope.md), A). | `App.svelte:2301`, `PasswordDialog.svelte:18-21` | confirmed |
| 60 | ~~Closing the last tab leaves the markup tool attached to it: Undo stays enabled and changes a closed document.~~ **Built 9 December** on the `0.2.2` branch, `0b8a49e` ([0.2.2-scope.md](0.2.2-scope.md), A). | `App.svelte:1879-1881` | confirmed |
| 61 | A dropped folder or non-PDF opens as an error tab, one per file; a deleted file stays in Open recent. The helpers for both (`isOpenablePath`, `removeRecent`) exist and are never called. | `App.svelte:2665`, `platform.ts:58`, `format.ts:31` | confirmed |
| 62 | Three commands do slow work on the UI thread: a big export freezes the window per page, and Show in Explorer on a share that has gone offline freezes it for the network timeout. | `lib.rs:165`, `174`, `shell.rs:121` | confirmed |
| 63 | Uninstalling leaves `%LOCALAPPDATA%\Vellum` behind with the stored page previews of the user's drawings, even with "Delete the application data" ticked. | `installer-hooks.nsh:62-70` | plausible; not run |

### Components on the canvas

| # | What | Where | Sure? |
|---|---|---|---|
| 64 | ~~With several arrows selected, changing Head overwrites every arrow's tail with the first one's.~~ **Built 9 December** on the `0.2.2` branch, `2964743` ([0.2.2-scope.md](0.2.2-scope.md), A). | `PropertiesStrip.svelte:150-154` | confirmed |
| 65 | ~~With several markups selected, choosing the value the first one already has does nothing to the rest.~~ **Built 9 December** on the `0.2.2` branch, `abfaf79` ([0.2.2-scope.md](0.2.2-scope.md), A). | `PopChoice.svelte:49`, `WeightControl.svelte:79` | confirmed |
| 66 | ~~A weight typed after pressing Enter lands on whichever markup is clicked next.~~ **Built 9 December** on the `0.2.2` branch, `60a4624` ([0.2.2-scope.md](0.2.2-scope.md), A). | `WeightControl.svelte:96-102` | plausible |
| 67 | ~~Clicking the custom-colour swatch to close the picker closes it and opens it again.~~ **Built 9 December** on the `0.2.2` branch, `1f372c8` ([0.2.2-scope.md](0.2.2-scope.md), A). | `PropertiesStrip.svelte:173-179`, `ColourPicker.svelte:107-109` | reported |
| 68 | ~~The colour picker stays open while the keyboard changes the selection, then recolours the new one.~~ **Built 9 December** on the `0.2.2` branch, `6630b7c` ([0.2.2-scope.md](0.2.2-scope.md), A). | `ColourPicker.svelte:110-115` | reported |
| 70 | A note's hover box runs off the bottom and the left of the drawing area. | `NoteLayer.svelte:290` | confirmed |
| 71 | The Markups list's dates go wrong after midnight: "now" is taken once, when the list mounts. | `MarkupsList.svelte:33` | confirmed |
| 72 | Four drags don't handle a lost pointer capture: the style bar's grip, the mini map, the scrollbars, and tabs in the title bar. After one, plain hovering carries on the drag. The sidebar divider already guards this. | `PropertiesStrip.svelte:207-218`, `MiniMap.svelte:362-377`, `CanvasScrollbars.svelte:74-96`, `TitleBar.svelte:169-194` | confirmed (no handler); trigger as reported |
| 73 | The mini map can stay up when it shouldn't, after it unmounts under the pointer. | `MiniMap.svelte:357-360` | reported |
| 74 | ~~A weight-slider drag released where it started records an empty undo step.~~ **Built 9 December** on the `0.2.2` branch, `4b3fea5` ([0.2.2-scope.md](0.2.2-scope.md), A). | `WeightControl.svelte:68-73` | reported |

### Window chrome and dialogs

| # | What | Where | Sure? |
|---|---|---|---|
| 75 | Document properties shows the document's scale, not the page in view's, and ignores View > Units: it can disagree with the status bar. | `PropertiesDialog.svelte:59` | confirmed |
| 76 | Export with Range picked and the box empty exports every page. | `ExportDialog.svelte:33-38` | confirmed |
| 77 | Calibrate can set a scale Drawing scale then refuses (an enlarged detail, 1:0.5): the dialog opens on its own error with Set disabled. | `measure.ts:323`, `scale.ts:26` | confirmed |
| 78 | Thumbnail requests still waiting aren't cancelled when the Pages panel goes: they render for a tab no longer shown, ahead of the new one's. | `Thumbnails.svelte:196-200` | confirmed |
| 79 | The sidebar's bookmark cache keeps one outline per document id for ever, and every save makes a new id. | `Sidebar.svelte:42-50` | confirmed |

### Signature and stamp dialogs

| # | What | Where | Sure? |
|---|---|---|---|
| 80 | A failed signature delete shows its error and wipes it in the same breath (the refresh clears it). Failures deleting unreadable ones are never shown. | `SignaturesDialog.svelte:95-116` | confirmed |
| 81 | ~~Renaming one of your own text stamps to a wording that exists, or to a built-in one, silently deletes a stamp with its colour and second line. Adding a duplicate silently does nothing.~~ **Built 9 December** on the `0.2.2` branch, `de1d02d` ([0.2.2-scope.md](0.2.2-scope.md), A). | `StampsDialog.svelte:69-75`, `stamps.ts:459-471` | confirmed |
| 82 | The field-token input can show something other than what's kept: Esc empties the box but not the value; a refused rename leaves the field blank. | `FieldInput.svelte:86-93`, `205-214` | confirmed |
| 83 | A deleted text or image stamp stays armed, and a deleted text stamp is armed again on the next launch. Signatures handle this; stamps don't. | `StampsDialog.svelte:104-115`, `App.svelte:956-963` | confirmed |
| 84 | ~~Save can store an imported signature in the previous ink, if pressed before the recolour finishes.~~ **Built 9 December** on the `0.2.2` branch, `1021bf5` ([0.2.2-scope.md](0.2.2-scope.md), A). | `SignaturePad.svelte:295` | plausible |
| 85 | A recolour that finishes after the dialog closed leaves the signature's picture in a blob URL that is never revoked. | `SignaturePad.svelte:96-113` | plausible |
| 86 | In the stamp grid, Esc always closes the whole grid, even from a field or its menu. | `StampGrid.svelte:124-131` | confirmed |
| 87 | Errors in Manage stamps are never cleared by a later success. | `StampsDialog.svelte:51-57` | confirmed |

### Printing

| # | What | Where | Sure? |
|---|---|---|---|
| 88 | Stop does nothing during "Preparing…", in Vector quality, or for a greyscale or black-lines Save as PDF. A print stopped while preparing still prints in full: the flag is cleared when sending starts and read only in the raster band loop. | `gdi.rs:437`, `610`, `rasterpdf.rs:35-62` | confirmed |
| 89 | Two-sided with Reverse, or with copies Vellum makes itself, puts the wrong sheets back to back. | `gdi.rs:472-485` | confirmed (the order) |
| 90 | ~~Pages > Area: the tabs stay clickable while the dialog is hidden, so the area can come from another document.~~ **Built 9 December** on the `0.2.2` branch, `18c1387` ([0.2.2-scope.md](0.2.2-scope.md), A). | `PrintDialog.svelte:309-321`, `sources.ts:28-30` | reported |
| 91 | Manual layout's "Printer minimum" margins are fixed when first worked out and don't follow a change of printer, or a layout remembered from another one. | `ManualLayout.svelte:100-114`, `245-260` | reported |
| 92 | A manual layout on a paper the printer doesn't have: the preview shows the whole sheet, the printer prints the middle of it. No warning. | `ManualLayout.svelte:240-242`, `gdi.rs:487-491` | plausible |
| 93 | N-up with To scale: the note says "prints at exactly 1:100" from the first page while a bigger page on the same sheet is shrunk silently. | `auto.ts:246-249`, `380-410` | confirmed |
| 94 | Two quick changes of paper can leave the preview with the first paper's margins (the reply is checked against the printer's name only). | `PrintDialog.svelte:247-260` | confirmed |
| 95 | On a change of printer the paper is matched by id before name, and custom ids differ between drivers. | `PrintDialog.svelte:234-239` | reported |
| 96 | The manual layout's margin stamp counts empty sheets: the second printed sheet says "sheet 3". | `manual.ts:440-444`, `469-471` | confirmed |
| 97 | The Fit note calls a print up to 0.5% off "the drawing's own scale". The print is right; the wording isn't. | `auto.ts:411-416` | confirmed |
| 98 | A layout file is barely checked: a negative page number passes. | `serial.ts:93-103` | confirmed |
| 99 | Thumbnail bitmaps that finish after the manual layout closes are never released. | `ManualLayout.svelte:691-711` | reported |

### Build and release tools

| # | What | Where | Sure? |
|---|---|---|---|
| 100 | The notices file ships no licence text for five crates in the exe (`webview2-com`, `webview2-com-sys`, `alloc-stdlib` twice, `selectors`), and doesn't list the Rust standard library. MIT and BSD ask for the text. | `make-notices.mjs:122-123` | confirmed |
| 101 | No cargo step uses `--locked`: a `Cargo.toml` change committed without its lock file would ship crate versions nobody built here. | `release.yml:46`, `ci.yml:40` | confirmed |
| 102 | The checkout leaves the job's write token in `.git/config` for every later step. One line: `persist-credentials: false`. | `release.yml:24` | confirmed |
| 103 | ~~`build-site.mjs --out` is guarded by a string prefix, then deleted recursively: `--out ../Vellum-old`, `--out site` or `--out src` all pass.~~ **Built 9 December** on the `0.2.2` branch, `b355cda` ([0.2.2-scope.md](0.2.2-scope.md), A). | `build-site.mjs:246`, `258` | confirmed |
| 104 | `fetch-pdfium.mjs` skips the download whenever a DLL is present, whatever its version: after a version bump, local builds and the licences script quietly use the old one. CI isn't affected. | `fetch-pdfium.mjs:26-29` | confirmed |
| 105 | The release exe carries the build machine's checkout path as a last place to look for `pdfium.dll`. Put it behind a debug-only condition. | `pdfium.rs:921` | confirmed |
| 106 | The release workflow's version check passes if the script's "am I the main module" test is ever false. | `set-version.mjs:86` | plausible |
| 107 | The deprecation warning `npm test` prints comes from `printToPdf.test.ts` (`shell: true`). Harmless; drop the option. | `printToPdf.test.ts:32`, `50` | confirmed |
| 108 | Non-ASCII characters in console output from two bench tools. | `bench.mjs:213-215`, `results-table.mjs:32-59` | reported |

## Backlog: larger, or needs a decision

| # | What | Where | Suggested home |
|---|---|---|---|
| 69 | With about 23 tabs or more, the ones past the window's width can't be reached: no scrolling, no list, and the "+" button and drag area are pushed out. | `TitleBar.svelte:316-331` | 0.2.2 if a scroll-into-view is enough; else with tear-off windows |
| 109 | The signing key is in the environment of every build-time dependency (the whole crate graph's build scripts, every Vite plugin). Sign in a separate step, and keep the secrets in an environment limited to `v*` tags. | `release.yml:51-56` | before 0.3.0's first RC |
| 110 | No content security policy, and the file commands take any path. No way to inject script was found; this is the second line of defence if one ever appears. | `tauri.conf.json:30`, `lib.rs:129-180` | 0.3.0 |
| 111 | A release build aborts on any panic (`panic = "abort"`, symbols stripped): one bad index in a render closes every tab. Not recorded anywhere as a decision. Keep it and say why, or unwind and turn panics into errors. | `Cargo.toml:101` | a decision |
| 112 | Touch: drags do nothing, and a touch during a mouse drag replaces it. Touch isn't claimed anywhere. | `input.ts:111-153` | a decision |
| 113 | A signature deleted in one window can still be placed from another. | `App.svelte:914-925` | with more than one window |
| 114 | Thumbnails build a full-size swapped copy of every big image, kept up to 1 GB a worker. | `pdfium.rs:1303`, `pdfium_swap.rs:577-603` | Speed |
| 115 | The memory sampler runs five times a second for ever in a release build, walking every process on the machine, for the debug overlay and the bench. Start it on first use. | `lib.rs:432`, `memory.rs:42-106` | 0.2.2 if small |
| 116 | A Vellum entry in a file, and clipboard JSON, are checked one level deep: a crafted one can throw on every paint or save. | `fileAnnots.ts:207-224`, `clip.ts:46-59` | 0.3.0 |
| 117 | A tiny dash pattern from another app's annotation makes hundreds of thousands of dash pieces and freezes the tab. | `draw.ts:133` | 0.3.0 |
| 118 | When the sheet size is written before the ratio ("A1 1:100 / A3 1:200"), the wrong one can win. | `scale.rs:230-249` | Measuring scales, round two |
| 119 | Thumbnails aren't asked for again when the pixel ratio changes. | `Thumbnails.svelte:119-135` | with 43 |
| 120 | Calibration, and the sheet-size correction, ignore `/UserUnit` until it has been read. Also, left from item 1: a measurement that came with the file takes its page's `/UserUnit` only when the ratio is changed by hand, so one stored with another unit stays as it is (ruled out of 0.2.1 by Matt, 29 November; sheets over 200 inches only). | `App.svelte:499`, `scale.rs:455-466` | with the `/UserUnit` item |
| 121 | A hole removed in the image-stamp preview can stay in the saved stamp (the flood starts from one pixel of a downscaled preview). | `StampEditor.svelte:263-283`, `knockout.ts:228` | with editing an image stamp |
| 122 | A greyscale or black-lines Save as PDF fails on sheets wider than 65,535 px (2.77 m at 600 dpi): one JPEG per strip. | `rasterpdf.rs:44-55` | when it's met |
| 123 | The print's margin stamp and labels use the standard Helvetica: non-Latin file names lose their characters. | `compose.rs:194-198` | Fonts (0.4.0) |
| 124 | Underlines on right-to-left text sit across the tops of the glyphs. | `text/quads.ts:20-77` | Fonts, other scripts |
| 125 | The homepage can deploy showing the previous release if GitHub's API lags the publish. | `pages.yml:18-19`, `build-site.mjs:249` | watch on the next release |
| 126 | `snap.rs` holds its lock across Win32 calls that could re-enter its own window procedure. No trigger found. | `snap.rs:100-154` | hardening |
| 127 | A file forwarded to a Vellum that is shutting down is lost, with no message. | `shell.rs:67-82` | hardening |
| 128 | A band bitmap is left behind when a streamed render fails part way. | `backendRenderer.ts:147-156` | hardening |
| 130 | If the window reports a zero size when minimised, a fitted view comes back at 5%. One check: minimise and restore at Fit page. | `viewer.ts:781` | reject if it can't happen |

## Carried over from the review before 0.2.0 (131 to 161)

The review before 0.2.0 ([review-0.2.0.md](review-0.2.0.md)) fixed its thirteen numbered items
and left a list called "Later", which was cut from that file on release day and kept in the
backlog. It is here now (moved 29 November 2026), numbered, so there is one list of known
faults. That review's code was out of scope for this one, so **none of these had been re-read
since its reviewers reported it on 25 November** (131 to 144 were, on 29 November, for part 2 of
[0.2.1-scope.md](0.2.1-scope.md); their rows say so): "Where" is the file to start in, not a line,
and "Sure?" is "reported" unless the row says otherwise. Those built in the 0.2.1 work are
struck through.

"Home" is where [roadmap.md](roadmap.md) puts it: **0.2.1** (named there as able to lose work
or change a file), **0.2.1, to size** (in the same groups, to be sorted into 0.2.1 or 0.2.2
once read), **0.2.2**, or **not placed**.

| # | What | Where | Sure? | Home |
|---|---|---|---|---|
| 131 | ~~**Recovery is thrown away silently** when the file has changed since, or when its size and date couldn't be read.~~ **Built 29 November**, `a1ce173`: offered with a warning that the markups may not sit where they did; only a record that can't be read at all is dropped. Into a changed file, the file's annotations known only by their place are left as it has them (`f1c2021`, after the closing review: an edit or delete restored by place could hit another annotation). Tests only. | `shell/recovery.ts`, `App.svelte` `afterOpenMarkups` | confirmed | 0.2.1 |
| 132 | ~~Recovery is written for the tab in front only, a second after a change.~~ **Built 29 November**, `3d735e9`: each tab has its own wait and its own record. Confirmed by reading: a change then a tab switch within the second wrote nothing for the changed tab. Sorted into 0.2.1 (a crash then loses those markups). Tests only. | `App.svelte` `scheduleRecovery` | confirmed (reading) | 0.2.1 |
| 133 | ~~Two recovery offers on one launch may collide in `ask()`.~~ **Built 29 November**, `b6246fe`: a question asked while another is up waits its turn. Read: opening files one at a time (items 2 to 5) already keeps two offers apart, except in the moment after a password is entered; `ask()` replaced the question on screen, whose answer never came, so its record was kept and then written over by the next one for that file. Sorted into 0.2.1. Tests only. | `App.svelte` `ask` | confirmed (reading) | 0.2.1 |
| 134 | After a failed commit, some edited annotations are drawn twice until the next save. Confirmed by reading (29 November): `hideAfterSave` runs before the commit, so after a failure the original file is reopened and an edited annotation from it is hidden by an `/NM` it doesn't have there. Display only: nothing is written wrongly. | `App.svelte` `writeSave`, `markupDoc.ts` `hideAfterSave` | confirmed (reading) | 0.2.2 (sorted 29 November: can't lose work or change a file) |
| 135 | ~~**"Save a copy" does nothing** if the reopen after a failed commit also fails.~~ **Built 29 November**, `829cdc1`: the copy is written from the frames the failed save fetched; if one is missing, it says which page and why. Save a copy stays on in the menu and on Ctrl+Shift+S for such a tab (`69cba8c`). Tests only. ~~Left: closing the tab still offers Save, which can't work there.~~ **Built 9 December** (0.2.2 branch, `3d3e132`): it offers Save a copy instead. | `App.svelte` `writeSave`, Save a copy | confirmed | 0.2.1 |
| 136 | ~~A `.vellum-save-*.tmp` file is left beside the drawing after a crash mid-save.~~ **Built 28 November**, `2459d2d`. Tests only. | `annot/mod.rs` `clear_stale_temps` | reported | 0.2.1 |
| 137 | ~~Ctrl+S pressed twice isn't guarded.~~ **Built 28 November**, `c67b9cc`. Tests only. | `shell/limiter.ts` `single` | reported | 0.2.1 |
| 138 | ~~No checks that a markup's numbers are finite (a NaN would block every save with an obscure error).~~ **Done 28 November**, `a88faa7`, with item 7, which was a source of one. | `shell/save.ts` `nonFiniteMarkup` | reported | 0.2.1 |
| 139 | ~~**Text from other apps is decoded as Latin-1**, not PDFDocEncoding.~~ **Built 29 November**, `5a62e87`; the writer now decodes as the reader does. Shown. | `annot/read.rs` | confirmed | 0.2.1 |
| 140 | ~~A UTF-8 `/NM` fails the save.~~ **Built 29 November**, `5a62e87` (with 139: the writer's own decoder had no UTF-8 branch), test `63aac57`. Confirmed: an annotation whose `/NM` is its id is found by name, and the save failed with "no annotation". Sorted into 0.2.1. Shown. | `annot/writer.rs` | confirmed | 0.2.1 |
| 141 | ~~**Deleting an annotation leaves its `/IRT` replies** behind.~~ **Built 29 November**, `6c6b997`: replies, and replies to them, go with it, with their pop-ups. Shown. ~~Left: a reply written inline in `/Annots` (no object number; against the standard) stays.~~ **Built 9 December** (0.2.2 branch, `1c00112`). | `annot/writer.rs` | confirmed | 0.2.1 |
| 142 | ~~A second pop-up can be written for an annotation.~~ **Built 29 November**, `b213696`. Not handled already, as the scope thought: a pop-up that names its note as `/Parent` with no `/Popup` back got a second one beside it on a redraw. Sorted into 0.2.1. Shown. | `annot/writer.rs` `write_popup` | confirmed | 0.2.1 |
| 143 | ~~**A dimension changed in another app loses its own `/Measure`.**~~ **Built 29 November**, `5affe15`: another app's dimension, which has no scale of its own in Vellum (item 1), keeps the file's `/Measure` when redrawn; one given a scale by hand gets Vellum's. Its `/Contents` is still Vellum's value. Shown. | `annot/writer.rs`, `annot/measure.rs` | confirmed | 0.2.1 |
| 144 | Annotation positions after a rebuilt (repaired) save are assumed to keep their order. **Not shown, 29 November**: tests (`1f57492`) delete by position through a rebuilt save on a broken file, plain and with an appended update that rewrote `/Annots`; lopdf's repair (where positions are read) and PDFium's rewrite (where they are applied) agree, and the order holds after. Left here, not struck: a file the two repair differently could still exist. | `annot/mod.rs` `prepare`, `markupDoc.ts` `reread` | checked (tests) | not placed (nothing to fix) |
| 145 | ~~Baking a signature or stamp assumes balanced `q`/`Q` in the page's content.~~ **Built 9 December** on the `0.2.2` branch, `f995f18` ([0.2.2-scope.md](0.2.2-scope.md), A). | `annot/bake.rs` | reported | not placed |
| 146 | A baked picture's soft mask has no `/Interpolate`. | `annot/image.rs` | reported | not placed |
| 147 | ~~A stamp of only `{author}`, with no author set, prints "{AUTHOR}".~~ **Built 9 December** on the `0.2.2` branch, `16758b9` ([0.2.2-scope.md](0.2.2-scope.md), A). | `markup/stamps.ts` | reported | 0.2.2 |
| 148 | ~~Toggling a stamp's date line re-dates the main line.~~ **Built 9 December** on the `0.2.2` branch, `e8b7769` ([0.2.2-scope.md](0.2.2-scope.md), A). | `markup/stamps.ts` | reported | 0.2.2 |
| 149 | ~~A stamp's separator tidy-up eats dashes in file names.~~ **Built 9 December** on the `0.2.2` branch, `2cca007` ([0.2.2-scope.md](0.2.2-scope.md), A). | `markup/stamps.ts` | reported | not placed |
| 150 | A turned crop can ask for a 4x buffer. | signature and stamp import; not located | reported | not placed |
| 151 | HEIC orientation may be applied twice. One portrait iPhone photo settles it; Matt saw one come in upright through the signature import on 14 November ([signatures-backend.md](signatures-backend.md)), before this doubt was raised. | `signature/import.rs`, `signature/wic.rs` | reported | not placed |
| 152 | ~~Updater: the count of other open Vellum windows is taken as zero when it can't be read.~~ **Built 9 December** on the `0.2.2` branch, `9d30a3c` ([0.2.2-scope.md](0.2.2-scope.md), A). | `update.rs`, `shell/update.ts` | reported | not placed |
| 153 | Updater: a failed install says "Nothing has changed" even if the installer had started. | `shell/update.ts` | reported | 0.2.2 |
| 154 | Updater: a retry downloads the update again. | `update.rs`, `shell/update.ts` | reported | not placed |
| 155 | Updater: the unsaved-markups question comes after the download, not before. | `shell/update.ts`, `App.svelte` | reported | 0.2.2 |
| 156 | Updater: whether a cancelled install can be told from a successful one. Needs a real machine. | `update.rs` | reported | not placed |
| 157 | README: "one check a day" and "sends nothing about you" slightly overstate. | `README.md` | reported | 0.2.2 |
| 158 | Print: queued title-block reads aren't cancelled when the dialog closes. | `PrintDialog.svelte`, `print/sources.ts` | reported | 0.2.2 |
| 159 | Print: reads for files that manual layout has closed still run, and warn. | `ManualLayout.svelte`, `print/sources.ts` | reported | not placed |
| 160 | Print: N-up ignores "Never enlarge small pages" (an older bug). | `print/model/auto.ts` | reported | 0.2.2 |
| 161 | Print: the preview canvas is drawn twice per resize step. | `PrintDialog.svelte`, `print/painter.ts` | reported | not placed |

## Rejected

| # | What | Why |
|---|---|---|
| 129 | Tool palette: a press-and-hold that doesn't end in a click "eats" the next click on a group button. | `holdStart` clears `held` on every pointer press (`ToolPalette.svelte:39`), so the next mouse click works. Only a keyboard press straight after could be eaten. |

## Checked and fine

The things worth knowing were looked at and held up.

- **An image swap can't reach a saved file.** Swaps are written only into a second document
  handle, opened per page and never saved; the annotation writer works on the file itself.
- **Links from a PDF**: only `http`, `https` and `mailto` are followed, checked in the front end
  and again in Rust. Launch actions, remote go-tos and attachments are never read, so no path
  from a document is ever opened.
- **What the web view may ask for**: no file-system, shell or opener plugin; no remote content;
  no devtools in a release build; the updater is https with a pinned key. Every command is
  listed with a verdict in the reviewer's table (not kept here: the two that matter are 17 and
  110).
- **The release pipeline**: every action pinned to a commit; no pull-request triggers; the
  PDFium download's hash is enforced; both lock files committed and `npm ci` used;
  `set-version` covers every file that carries the version; the homepage builder escapes what
  it inserts.
- **Print geometry**: the printable-area offset applied once; non-square DPI handled per axis;
  no seams between bands; every GDI handle released on every path, including cancel.
- **Measuring maths**: feet-and-inches rounding carries before it splits; no "-0"; imperial
  scales round-trip; self-crossing areas say so; `/Measure` factors include `/UserUnit`.
- **The engine has no Svelte in it**, and navigation maths in `viewMath.ts` is pure.
- **Rolling lists**: the Markups list and search results are keyed by id with no positional
  CSS.
- **The edit lock** holds on every command checked, except the crop grips (36).
- **Signatures**: nothing in local storage but an id, no log line carries one, thumbnails'
  URLs are revoked. The one gap is 85.

## Pure maths with no test

The house rule is that navigation maths stays covered. These aren't, or only through something
else:

- **Navigation**: `viewMath.pinchZoomFactor`, `deltaToPixels`, `visibleWorldRect`; and maths
  kept inline in `viewer.ts` rather than in `viewMath` (centring in `gotoPage`, the page-end
  clamp in `scrollBy`, the columns width in `fitRectFor`, `zoomStops`, `previewScale`,
  `regionRequest`). `App.svelte` `viewRect()` and `pointOn()`.
- **Markup**: `shape.dragBox` with Shift on a flat box (item 7), `mapPoints`, `orthoFrom`,
  `squareFrom`, `turnPointsBy`; `markupTool.screenDeltaToPage` (item 33); `pdf.toContent`'s
  opacity merging (item 21); `pdf.rectToUser`; `annotation.boxInset`; `stamps.transformOps`.
- **Measuring**: dragging a level dimension's ends (item 26); `measurementParts`; `orientFor`.
- **Text**: `quads.runDirection` for leftward runs; `text.rs` `encode_layer` on the Rust side.
- **Print**: the raster-to-device mapping in `gdi.rs` `print_sheet` (inline, not a function);
  `margins_mm`; `bands::crop_rows`; `manual.sheetStamp` (item 96); `auto.sizingInfo` for N-up
  with To scale (item 93); `serial.restore` with a bad page (item 98).
- **Signatures**: `frame.between`, `frame.bounds`; `knockout.tidy`, `distance`.

## Dead code

Nothing calls these outside tests. Safe to delete unless a use is planned.

- **Back end**: `Docs::open_pdf_bytes`, `PdfiumState::open_memory`, `DocSource::Memory`,
  `Reopen::Memory`, `Doc._bytes` (docs.rs's header and ARCHITECTURE.md say printing uses them;
  it doesn't); `Docs::kind`; `PdfiumState::page_sizes`, `wait_idle`; `WorkerCtx::index`;
  `SendOptions.bin`, `Capabilities.bins`, `SheetRenderer.sheets`; the `stamp_add` command.
- **Engine and view**: `viewMath.intersects`, `intersectionArea`; `tiles.visibleTileRange`;
  `TileCache.has`; `ThumbnailQueue.peek`, `dispose`, `cachedBytes`; `MarkupTool.finishCloud`,
  `drawingCloud`, `selectionLocked`; `MarkupDoc.onPage`, `savedIds`; `HitList.onPage`,
  `indexOf` (item 54 wants it).
- **Markup**: `stamps.STAMP_COLOURS`, `defaultSub`; `geometry.drawnBounds`; `listing.listText`;
  `kinds/stamp.armedStamp`; `pageScale.pageScaleText`; `FileAnnot.measured` (item 1 wants it);
  `quads.quadHeight`; `strokes.toSvg`, `pathData`.
- **Shell and components**: `platform.isOpenablePath`, `format.removeRecent` (item 61 wants
  both); the `kinds` prop of `PropertiesStrip`; `Loupe`'s `zoom` and `size` props;
  `SignaturePad`'s `saveButton`; `StampsDialog`'s `busy`; `stamps/api.addStamp`.
- **Print**: `geom.translate`; `auto.layoutSummary`; `manual.moveItem`; `painter.isSharp`; the
  `sizing === "manual"` branches in `PrintDialog` (only an old stored preset reaches them).
- **Tools**: `tools/results-table.mjs` (spike only); unused step kinds in `screenshots.mjs`.
- **Stale comments**: `fetch-pdfium.mjs:4`, `reedit.ts` header, `Cargo.toml:58`.

One oddity: `src-tauri/src/annot/commands.rs` has a NUL byte near offset 8141, so ripgrep treats
it as a binary file and a plain search skips its 15 commands.

## For 0.3.0: what page operations will meet in the thumbnail sidebar

Everything in `Thumbnails.svelte` and `thumbnails.ts` is keyed by page index: the `each` block,
the requested, drawn, near and base maps, the markup epochs, the queue's cache key
(`docId|page|maxSide`), `forgetPage`, and "lowest page first". A reorder or a delete would
leave every cached bitmap and every request in flight attached to the wrong slot. It needs a
stable page identity from the virtual page list, with the queue mapping it to a source page
when it renders.

Also absent, and needed: rotation (boxes, bitmaps and the markup overlay are all unrotated); a
selection model; a drag source and drop target; keyboard movement; the edit-lock gate. The list
isn't virtualised (fine at 300 pages, not for a slide sorter at thousands), the intersection
observer is attached only at mount (inserted pages would never be observed), the "scroll
current into view" effect would fight a drag's auto-scroll, and the remount on a new document
id would reset the scroll after every operation.
