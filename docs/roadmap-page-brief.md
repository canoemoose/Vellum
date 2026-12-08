# Vellum homepage: roadmap page brief

A second page for the site, `site/roadmap.html`: what's coming, for someone deciding whether
Vellum will do what they need. Agreed with Matt on 8 December 2026. Everything in the homepage
briefs ([homepage-brief.md](homepage-brief.md), [homepage-redesign-brief.md](homepage-redesign-brief.md),
[homepage-layout-brief.md](homepage-layout-brief.md)) still stands for this page: relative
paths, no third-party requests, no client-side JavaScript needed, APCA for text contrast, UK
English, phone width, both themes equally finished.

## Status: done (8 December 2026)

Built as briefed, on `main`, and looked at by Matt in both themes and at phone width. Choices made in building it:

- **Each band is marked by how sure it is**: Next has a filled dot and solid cards with an
  accent edge, Planned a ring and plain cards, Exploring a dashed ring and dashed cards.
- **"Not planned" is in**, kept by Matt (8 December).
- **The copy was reworded for a technical reader** (Matt, 8 December): CAD and PDF terms
  (object snap, OCR, form fields, certificate signing), and nothing about libraries or the
  back end. Compare keeps its plain wording until it's designed.
- **The served site has no comments** (Matt, 8 December: comments in the GitHub source are
  fine, publishing them in the page isn't). `build-site.mjs` strips HTML comments, whole-line
  script comments and CSS comments from what it writes to `site-dist/`; the source keeps them.
  Tested on both pages and the stylesheet.
- **The 0.1 line** has no release notes to link (0.1.1's are a test), so it links All versions.
- **The page has no theme buttons**: it follows the system theme. The homepage's buttons don't
  carry over, as nothing is stored.
- **On a phone the nav is the mark and the Download button**, as on the homepage, so the
  Roadmap link there is in the footer only.
- **The tests check** that both pages fill, that the roadmap page names no version or date
  above Recently shipped, and that neither loads anything from another site.

## What was decided

- **A public page, written as its own copy** (by Claude, like the rest of the site), not
  generated from [roadmap.md](roadmap.md), which is
  internal: review numbers, patches, testers' names, parked items. The page names features a
  visitor would recognise, nothing else.
- **No version numbers and no dates.** The internal roadmap says a release's contents are only
  a suggestion until its brief is written, and that the later releases' order is a guess. A
  public "0.4.0" or "spring" turns that into a promise.
- **Three bands, by how sure each item is: Next, Planned, Exploring.** Not "Now", because
  nothing on the page is something Vellum does today (Matt). The labels say how firm each item
  is, not when, so they stay true however long a release takes.
- **"Exploring" is where the investigations go**, said plainly: digital signatures and
  password protection need a library PDFium doesn't have, so they're being looked into, not
  promised (Matt: the investigating phase is good).
- **Requests are welcome**: a link to open a GitHub issue (Matt, 8 December). Issues are on for
  the repository; Discussions are off and stay off.
- **A "Recently shipped" band**, so the page shows the roadmap actually moves.

## The page

Same header, footer, fonts and colours as the homepage. A short hero, then the bands in order,
then shipped, then the request link. Each item is a headline and one or two lines; no
screenshots (nothing to show yet). Proposed copy below; adjust the wording to fit the page, keep
the content.

**Hero.** Headline along the lines of "What's coming / to Vellum." with one line under it:
"Where Vellum is going next. No dates: each release ships when it's ready."

**Next** (the next feature release, 0.3.0)

- **Pages.** Reorder, rotate, delete and merge pages, from the thumbnails. A grid of every
  page for rearranging a long set.
- **More room for the drawing.** A full-screen view for reading a sheet or showing it in a
  meeting, and fewer bars around the document.
- **Preferences.** One place for settings such as your name on markups and tool defaults.

**Planned** (0.4.0 and 0.5.0, in that order, without the numbers)

- **Layers.** Switch a drawing's layers on and off.
- **Measuring that snaps** to line ends, corners and intersections.
- **Search scanned drawings**, and read their scale, by recognising the text.
- **A count tool.**
- **Fill in PDF forms.**
- **Mark up images**, and drop an image onto a page.

**Exploring**

- **Digital signatures.** Checking whether a signed PDF's signatures are valid, and signing
  one with a certificate. (The signatures Vellum places today are drawn ones.)
- **Password protection** when saving.
- **Compare two revisions** of a drawing and see what changed.
- **Tabs that tear off** into their own window.

**Recently shipped.** The feature releases, newest first, each a line and a link to its notes:

- **0.2: Markup, measuring and signatures** (25 November 2026), with "and fixes since in
  0.2.1" linking the releases list.
- **0.1: The fast viewer** (13 November 2026): the first release. Check the 0.1 notes for a
  better one-line summary.

**Requests.** "Something missing? Ask for it on GitHub." linking
`https://github.com/canoemoose/Vellum/issues/new`. No issue template for now.

Leave out: patches, faults, speed work, fonts, anything parked, every name.

**Possibly: "Not planned".** A line such as "Vellum marks drawings up; it won't edit what's
drawn on them." Not agreed: Matt to decide on the built page. Build it so it's one block to
delete.

## Links into it

- The homepage nav gets "Roadmap" between Install and GitHub; the footer gets it too.
- The roadmap page's nav links back: the brand to `index.html`, Features and Install to
  `index.html#features` and `index.html#install`.
- `<title>`, description and Open Graph tags of its own; the same `og.png` is fine.

## The build

`tools/build-site.mjs` fills `{{placeholders}}` in `index.html` only. The roadmap page needs at
least `{{downloadUrl}}`, `{{downloadLabel}}` and `{{notesUrl}}` for the nav button and footer,
so fill every `.html` in the output, not just `index.html`. A page that uses an unknown
placeholder must still throw. Cover it in `tools/build-site.test.mjs`. The candidate line
(`fillCandidate`) stays on the homepage only. The Pages workflow already triggers on
`site/**`, so it needs no change.

The header and footer are duplicated between the two pages. That's acceptable for two pages:
note it in a comment at the top of each so a change to one is made to both.

## Keeping it current

The main risk is a stale page. Add one step to Releasing in `CLAUDE.md`: at a feature release,
move its headline from Next to Recently shipped, and move the next release's items up from
Planned. Add a line at the top of [roadmap.md](roadmap.md) saying the public page exists and
is kept in step at each feature release.

## Done when

- The page is built and both pages pass in both themes, at phone width and wide.
- `node tools/build-site.mjs` writes both pages filled; the tests pass.
- Matt has looked at the built page locally and decided on "Not planned".
- Committed on `main` (or a branch if the session prefers); not pushed, since pushing deploys
  it.

## Also changed, 8 December 2026

Agreed with Matt after the page was built:

- **Exploring is two by two**, not three and one left over; one column on a phone.
- **The homepage's closing section links to the roadmap**: "See what's coming", under the
  download button. On a phone the nav hides its links, so this and the footer are the way in.
- **The homepage hero keeps off the screen's edges.** From 1280 px it filled the width to within
  about 32 px each side (at 1920 the block was 1,904 px). Its side margin is now about 5% of
  the width (24 to 120 px; 96 px at 1920), with the window shrinking to make room. The nav
  matches it on both pages, so it doesn't change width when you click between them (Matt); the
  roadmap's content stays 1180 px, centred under it.
- **On a phone the nav keeps the name "Vellum"** beside the mark, so there's an obvious way
  home, and the Roadmap link (hidden on the roadmap page itself). Features, Install and GitHub
  still go below 720 px.
- ~~**A theme control in the nav of both pages**: System, Light, Dark.~~ **Dropped 8 December**
  (Matt): built, then taken out. The theme is picked only with the homepage's Dark and Light
  buttons under the themes picture, and passed through to the roadmap. **Nothing is stored**
  (Matt): a choice travels in the links between the two pages (`?theme=dark`), so clicking
  through doesn't flash back to the system theme. A head script applies it before the page is
  drawn; `site/theme.js` takes it out of the address bar, so a refresh or a copied link follows
  the system again. The served script has its comments stripped too.
- **Every band's subtitle is gone**; the top line explains the bands.
