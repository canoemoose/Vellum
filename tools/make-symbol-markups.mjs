#!/usr/bin/env node
// A test file for the standard Symbol font in the save (docs/0.2.2-scope.md, B, D4): a text box,
// a callout, a dimension and a text stamp whose text holds a sample of each group of characters
// Vellum now writes in Symbol (Greek capitals and small letters, maths signs, arrows), made the
// way a save makes them: the markups go through the app's own spec builders (src/lib/markup,
// loaded through Vite) and the app's own writer (src-tauri, annot::apply, through the
// apply-changes example). The page says, in plain ASCII, what each should read. Matt opens it in
// Acrobat, Foxit, PDF-XChange and Edge, and edits the text box in one of them.
//
//   node tools/make-symbol-markups.mjs [out.pdf]   (default test-files/symbol-markups.pdf)
//
// Needs cargo on PATH (on the GNU-toolchain machine: `source ~/.vellum-toolchain/env.sh`
// first); honours CARGO_TARGET_DIR. The first run builds the example, which takes a minute.

import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runnerImport } from "vite";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = resolve(process.argv[2] ?? join(root, "test-files", "symbol-markups.pdf"));
const W = 842, H = 595; // A4 landscape, points

// ---------------------------------------------------------------- the app's spec builders

const load = async (p) => (await runnerImport(join(root, p), { configFile: false, root, logLevel: "error" })).module;
const { toSpec } = await load("src/lib/markup/spec.ts");
const { changesFor } = await load("src/lib/markup/history.ts");
const { opsBounds, opsFor } = await load("src/lib/markup/ops.ts");
const { rectToUser, toContent } = await load("src/lib/markup/pdf.ts");
const { defaultStyle, DEFAULT_TEXT } = await load("src/lib/markup/types.ts");
const { fitText } = await load("src/lib/markup/textbox.ts");
const { textSize } = await load("src/lib/markup/stamps.ts");
const { kindOf } = await load("src/lib/markup/kinds/index.ts");

const frame = { quarterTurns: 0, bbox: [0, 0, W, H] };
const when = "2026-12-09T12:00:00.000Z";
const meta = { author: "Vellum test", created: when, modified: when };
const RED = [0.85, 0.1, 0.1], BLUE = [0.1, 0.25, 0.8], GREEN = [0.1, 0.55, 0.2];

// Page coordinates: points, y down from the top left.
const GREEK_UPPER = "ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ";
const GREEK_LOWER = "αβγδεζηθικλμνξοπρςστυφχψω";
const MATHS = "∞ √ ∑ ∏ ∫ ∂ ∇ ∠ ≈ ≠ ≡ ≤ ≥ ∝ ∈ ∉ ⊂ ⊃ ∩ ∪ ∀ ∃ ∅ ⊥ − ⋅ ′ ″ ∴";
const ARROWS = "← ↑ → ↓ ↔ ⇐ ⇑ ⇒ ⇓ ⇔ ↵";
const textBox = fitText({
  id: "sym-textbox", page: 0, kind: "text", rect: [40, 90, 470, 100], style: { ...defaultStyle("text"), stroke: RED }, meta,
  text: `Greek: ${GREEK_UPPER}\n${GREEK_LOWER}\nMaths: ${MATHS}\nArrows: ${ARROWS}\nWinAnsi, in Helvetica: ± × ÷ ° µ ²`,
  textStyle: { ...DEFAULT_TEXT, size: 11, colour: RED },
});
const boldBox = fitText({
  id: "sym-bold", page: 0, kind: "text", rect: [500, 90, 800, 100], style: { ...defaultStyle("text"), stroke: BLUE }, meta,
  text: "Bold italic Times, centred: span ≥ 3 m, Δh ≤ 25 mm, θ ≈ 30°",
  textStyle: { ...DEFAULT_TEXT, size: 12, colour: BLUE, family: "times", bold: true, italic: true, align: "center" },
});
// What neither font has, in a box of its own: Vellum draws a markup holding one on its overlay
// (markupDoc.ts liftAlways), which would hide PDFium's drawing of the box above in Vellum.
const tickBox = fitText({
  id: "sym-neither", page: 0, kind: "text", rect: [40, 250, 300, 260], style: { ...defaultStyle("text"), stroke: RED }, meta,
  text: "In neither font: a tick ✓, ř",
  textStyle: { ...DEFAULT_TEXT, size: 11, colour: RED },
});
const callout = fitText({
  id: "sym-callout", page: 0, kind: "callout", tip: [520, 330], elbow: null, rect: [600, 260, 800, 270], style: { ...defaultStyle("callout"), stroke: RED }, meta,
  text: "Check Δh ≤ 25 mm here; Ω ≥ 4.7 k",
  textStyle: { ...DEFAULT_TEXT, size: 11, colour: RED },
});
const content = { type: "text", label: "Ω checked", sub: "α = 0.5, β ≥ 2, Δt → 0", colour: GREEN };
const [sw, sh] = textSize(content);
const stamp = { id: "sym-stamp", page: 0, kind: "stamp", rect: [560, 420, 560 + sw, 420 + sh], content, signature: false, style: kindOf("stamp").defaultStyle(), meta };
const dimension = {
  id: "sym-dimension", page: 0, kind: "measureLength", style: { ...kindOf("measureLength").defaultStyle(), stroke: BLUE }, meta,
  scale: 100, userUnit: 1, fmt: { units: "m", decimals: 2 }, labelSize: 10, from: [60, 470], to: [380, 470], offset: 0, ends: "bar", font: "helvetica",
};

const markups = [textBox, boldBox, tickBox, callout, stamp, dimension];
const changes = changesFor([], markups, (m) => toSpec(m, frame));

// A dimension's value is numbers and units, which WinAnsi has: the app never puts Symbol's
// characters in one. To show the same writing in a dimension, its value is given "Δ = " in
// front here, through the same text operation and appearance code; its private copy is left
// out so Vellum reads it back from the standard keys, with that text.
{
  const c = changes.find((x) => x.spec.nm === dimension.id);
  const ops = opsFor(dimension).map((o) => (o.t === "text" ? { ...o, lines: o.lines.map((l) => `Δ = ${l}`) } : o));
  const ap = toContent(frame, ops);
  const box = rectToUser(frame, opsBounds(ops));
  const r = c.spec.rect;
  c.spec.rect = [Math.min(r[0], box[0]), Math.min(r[1], box[1]), Math.max(r[2], box[2]), Math.max(r[3], box[3])];
  c.spec.appearance = { ...c.spec.appearance, ops: ap.ops, bbox: box, fonts: ap.fonts, states: ap.states };
  c.spec.contents = `Δ = ${c.spec.contents}`;
  delete c.spec.vellum;
}
const value = changes.find((x) => x.spec.nm === dimension.id).spec.contents.replace("Δ", "Delta");

// ---------------------------------------------------------------- the page, labelled

const esc = (s) => s.replace(/[\\()]/g, (ch) => "\\" + ch);
const label = (x, y, size, s) => `BT /F1 ${size} Tf ${x} ${H - y} Td (${esc(s)}) Tj ET`;
const labels = [
  label(40, 30, 14, "Vellum: characters written in the standard Symbol font (0.2.2)"),
  label(40, 48, 8, "Made through Vellum's own spec builders and writer. Each coloured item is an annotation; the labels are page text."),
  label(40, 60, 8, "Open in Acrobat, Foxit, PDF-XChange and Edge; then edit the top red text box in one of them (add a word)."),
  label(40, 84, 8, "1. Text box. Greek capitals Alpha to Omega, small alpha to omega (with final sigma), maths signs, arrows;"),
  label(40, 220, 8, "   last line: plus-minus, times, divide, degree, micro, squared, in Helvetica."),
  label(40, 244, 8, "2. What neither font has: the tick and r-caron show as \"?\" in other apps (Vellum shows them)."),
  label(500, 84, 8, "3. Bold italic Times text box, centred: Symbol's one face"),
  label(500, 130, 8, "   Reads: span >= 3 m, Delta h <= 25 mm, theta ~= 30 degrees"),
  label(600, 250, 8, "4. Callout. Reads: Check Delta h <= 25 mm here;"),
  label(600, 290, 8, "   Omega >= 4.7 k"),
  label(560, 410, 8, "5. Text stamp. Reads: OMEGA CHECKED, then"),
  label(560, 425 + sh, 8, "   alpha = 0.5, beta >= 2, Delta t -> 0"),
  label(60, 440, 8, `6. Dimension at 1:100. Its value reads: ${value}`),
  label(60, 452, 8, "   (Vellum never writes Symbol's characters in a dimension's value: forced in here, to show the same writing.)"),
];
const pageContent = labels.join("\n") + "\n";

/** A one-page PDF with the labels as page text, Helvetica. */
function basePdf() {
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    `<< /Length ${Buffer.byteLength(pageContent, "latin1")} >>\nstream\n${pageContent}endstream`,
  ];
  let pdf = "%PDF-1.7\n";
  const at = [];
  objs.forEach((o, i) => {
    at.push(Buffer.byteLength(pdf, "latin1"));
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = Buffer.byteLength(pdf, "latin1");
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${at.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, "latin1");
}

// ---------------------------------------------------------------- the app's writer

const work = mkdtempSync(join(tmpdir(), "vellum-symbol-"));
try {
  const base = join(work, "base.pdf"), json = join(work, "changes.json");
  writeFileSync(base, basePdf());
  writeFileSync(json, JSON.stringify(changes));
  mkdirSync(dirname(out), { recursive: true });
  const r = spawnSync("cargo", ["run", "--quiet", "--example", "apply-changes", "--", base, json, out], { cwd: join(root, "src-tauri"), stdio: "inherit" });
  if (r.status !== 0) throw new Error(`cargo run --example apply-changes failed (${r.error?.message ?? `exit ${r.status}`})`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
console.log(`wrote ${out}`);
