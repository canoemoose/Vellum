#!/usr/bin/env node
// The Symbol font trial (0.2.1 scope, part 2, D; roadmap 0.2.1 "Try the standard Symbol font").
//
// Writes one PDF for Matt to open in Acrobat, Edge and Bluebeam: a text box, a callout and a
// dimension, each as Vellum writes them (FreeText, FreeText with /IT /FreeTextCallout, a Line
// with /IT /LineDimension and a /Measure), whose appearances draw the ordinary text in
// Helvetica (WinAnsi, as Vellum does now) and switch to the standard Symbol font for the
// characters WinAnsi lacks: Δ, Ω, ≥, ≤ and ≠. Both are among the standard 14 fonts, so nothing
// is embedded. Beside them, the same text box as Vellum writes it today, with "?" for those
// characters, to compare.
//
// Nothing in the app changes. The app's writer can't make this file as it stands: it gives
// every font in an appearance /Encoding /WinAnsiEncoding, and Symbol must have none (its glyphs
// are reached through its own encoding: Δ is byte 0x44). That is the change the writer would
// need if the trial holds up.
//
//   node spikes/symbol-font/make.mjs [out.pdf]
//
// Default output: bench-output/symbol-font/symbol-font-trial.pdf (git-ignored).

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const out = resolve(process.argv[2] ?? join(root, "bench-output", "symbol-font", "symbol-font-trial.pdf"));

// ---------------------------------------------------------------- fonts

/** Characters Symbol draws, with their code in Symbol's built-in encoding and width (1/1000 em, Adobe's Symbol AFM). */
const SYMBOL = new Map([
  ["Δ", { code: 0x44, w: 612 }], // Delta
  ["Ω", { code: 0x57, w: 768 }], // Omega
  ["≥", { code: 0xb3, w: 549 }], // greaterequal
  ["≤", { code: 0xa3, w: 549 }], // lessequal
  ["≠", { code: 0xb9, w: 549 }], // notequal
]);

/** Helvetica widths (Adobe's AFM) for printable ASCII, 32 to 126. */
const HELV = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
  1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
  333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];
const helvWidth = (ch) => {
  const c = ch.codePointAt(0);
  return c >= 32 && c <= 126 ? HELV[c - 32] : 556;
};

/** A PDF literal string from bytes (codes 0 to 255), escaped. */
function literal(codes) {
  let s = "(";
  for (const c of codes) {
    if (c === 0x28 || c === 0x29 || c === 0x5c) s += "\\" + String.fromCharCode(c);
    else if (c < 32 || c > 126) s += "\\" + c.toString(8).padStart(3, "0");
    else s += String.fromCharCode(c);
  }
  return s + ")";
}

/**
 * Text as runs of one font: Helvetica for what WinAnsi has, Symbol for the five. `today`: as
 * Vellum writes it now, every character outside WinAnsi a "?" in Helvetica.
 */
function runs(text, today = false) {
  const out = [];
  for (const ch of text) {
    const sym = SYMBOL.get(ch);
    const font = sym && !today ? "Sym" : "Helv";
    const code = sym ? (today ? 0x3f : sym.code) : ch.codePointAt(0);
    const w = sym && !today ? sym.w : helvWidth(sym ? "?" : ch);
    const last = out[out.length - 1];
    if (last && last.font === font) {
      last.codes.push(code);
      last.w += w;
    } else out.push({ font, codes: [code], w });
  }
  return out;
}

/** Content-stream operators drawing `text` at (x, y), size `size`, font by font. */
function textOps(text, x, y, size, today = false) {
  let ops = `BT ${x} ${y} Td`;
  for (const r of runs(text, today)) ops += ` /${r.font} ${size} Tf ${literal(r.codes)} Tj`;
  return ops + " ET";
}

const widthOf = (text, size, today = false) => (runs(text, today).reduce((a, r) => a + r.w, 0) * size) / 1000;

// ---------------------------------------------------------------- objects

// Index + 1 is the object number; 1 to 3 (the catalog, the page tree, the page) are filled in last.
const objects = [null, null, null];
const add = (body) => (objects.push(body), objects.length);
const ref = (n) => `${n} 0 R`;

/** A UTF-16BE text string with a byte-order mark, as Vellum writes non-ASCII /Contents. */
function utf16(s) {
  let hex = "FEFF";
  for (let i = 0; i < s.length; i++) hex += s.charCodeAt(i).toString(16).padStart(4, "0").toUpperCase();
  return `<${hex}>`;
}

function stream(dict, content) {
  const bytes = Buffer.from(content, "latin1");
  return { dict: `${dict} /Length ${bytes.length}`, bytes };
}

const helv = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
// No /Encoding: Symbol's own (Δ is 0x44). With WinAnsiEncoding, as the app's writer gives every
// font now, byte 0x44 would ask Symbol for a glyph named "D", which it doesn't have.
const sym = add("<< /Type /Font /Subtype /Type1 /BaseFont /Symbol >>");
const fonts = `/Font << /Helv ${ref(helv)} /Sym ${ref(sym)} >>`;

/** An appearance stream (form XObject) over `bbox`. */
const appearance = (bbox, ops) => add(stream(`<< /Type /XObject /Subtype /Form /FormType 1 /BBox [${bbox.join(" ")}] /Resources << ${fonts} >>`, ops));

const page = 3; // the page's object number, written below
const annots = [];
const now = "D:20261129120000Z";
const common = `/P ${page} 0 R /F 4 /M (${now}) /T (Vellum trial)`;
const BLUE = "0 0 1";
const RED = "0.85 0.1 0.1";

// 1. A text box (FreeText), its text in two fonts.
const TEXT = "Ground beam Δ = 12 mm, R = 4.7 kΩ; span ≥ 3 m, load ≤ 5 kN, cover ≠ 20 mm";
function textBox(rect, text, today) {
  const [x0, y0, x1, y1] = rect;
  const size = 11;
  const ops = [`${RED} RG 1 w ${x0 + 0.5} ${y0 + 0.5} ${x1 - x0 - 1} ${y1 - y0 - 1} re S`, `${RED} rg`, textOps(text, x0 + 6, y1 - 6 - size * 0.8, size, today)].join("\n");
  const ap = appearance(rect, ops);
  annots.push(
    add(
      `<< /Type /Annot /Subtype /FreeText ${common} /NM (${today ? "trial-today" : "trial-textbox"}) /Rect [${rect.join(" ")}] /Contents ${utf16(text)} ` +
        `/DA (${RED} rg /Helv ${size} Tf) /DS (font: Helvetica,sans-serif ${size}pt; text-align:left; color:#D91A1A) /Q 0 ` +
        // No /C: on a FreeText it's the background (ISO 32000-1, 12.5.6.6), and the app writes it
        // only for a filled box (textbox.ts textBoxSpec). Written as the red, every app that redrew
        // the box on an edit filled it red under red text (Matt, 30 November).
        `/BS << /W 1 /S /S >> /AP << /N ${ref(ap)} >> >>`,
    ),
  );
}
textBox([60, 440, 60 + widthOf(TEXT, 11) + 16, 470], TEXT, false);

// 2. A callout (FreeText, /IT /FreeTextCallout): a box and a leader with an arrow to a point.
{
  const text = "Check Δh ≤ 25 mm here";
  const size = 11;
  const w = widthOf(text, size) + 16;
  const box = [360, 300, 360 + w, 328];
  const tip = [200, 250];
  const knee = [330, 314];
  const start = [360, 314];
  const rect = [tip[0] - 6, tip[1] - 6, box[2], box[3]];
  // /RD is left, bottom, right, top, as the app writes it (annotation.ts boxInset) and every app
  // reads it. Written left, top, right, bottom, every app put the box's grips at the bottom of
  // /Rect, under the drawn box (Matt, 30 November).
  const dx = knee[0] - tip[0], dy = knee[1] - tip[1], len = Math.hypot(dx, dy);
  const ux = dx / len, uy = dy / len;
  const a = 9, h = 3.5;
  const arrow = `${tip[0] + ux * a - uy * h} ${tip[1] + uy * a + ux * h} m ${tip[0]} ${tip[1]} l ${tip[0] + ux * a + uy * h} ${tip[1] + uy * a - ux * h} l S`;
  const ops = [
    `${RED} RG 1 w ${box[0] + 0.5} ${box[1] + 0.5} ${box[2] - box[0] - 1} ${box[3] - box[1] - 1} re S`,
    `${tip[0]} ${tip[1]} m ${knee[0]} ${knee[1]} l ${start[0]} ${start[1]} l S`,
    arrow,
    `${RED} rg`,
    textOps(text, box[0] + 6, box[1] + 9.5, size),
  ].join("\n");
  const ap = appearance(rect, ops);
  annots.push(
    add(
      `<< /Type /Annot /Subtype /FreeText /IT /FreeTextCallout ${common} /NM (trial-callout) /Rect [${rect.join(" ")}] /RD [${box[0] - rect[0]} ${box[1] - rect[1]} ${rect[2] - box[2]} ${rect[3] - box[3]}] ` +
        `/CL [${tip.join(" ")} ${knee.join(" ")} ${start.join(" ")}] /LE /OpenArrow /Contents ${utf16(text)} ` +
        `/DA (${RED} rg /Helv ${size} Tf) /DS (font: Helvetica,sans-serif ${size}pt; text-align:left; color:#D91A1A) /Q 0 ` +
        `/BS << /W 1 /S /S >> /AP << /N ${ref(ap)} >> >>`, // no /C, as the text box
    ),
  );
}

// 3. A dimension (Line, /IT /LineDimension) whose value carries a Δ, with a /Measure at 1:100.
{
  const p0 = [80, 160], p1 = [400, 160];
  const text = "Δ = 11.29 m";
  const size = 10;
  const w = widthOf(text, size);
  const mid = (p0[0] + p1[0]) / 2;
  const bar = (x) => `${x} ${p0[1] - 5} m ${x} ${p0[1] + 5} l S`;
  const ops = [`${BLUE} RG 0.75 w ${p0.join(" ")} m ${p1.join(" ")} l S`, bar(p0[0]), bar(p1[0]), `${BLUE} rg`, textOps(text, mid - w / 2, p0[1] + 4, size)].join("\n");
  const rect = [p0[0] - 2, p0[1] - 6, p1[0] + 2, p0[1] + 18];
  const ap = appearance(rect, ops);
  // 1:100 on paper points: 1 pt = 0.3528 mm on paper = 35.28 mm = 0.03528 m on the ground.
  const measure = `<< /Type /Measure /Subtype /RL /R (1:100) /X [<< /Type /NumberFormat /U (m) /C 0.035278 /D 100 /SS () >>] /D [<< /Type /NumberFormat /U (m) /C 1 /D 100 /SS () >>] /A [<< /Type /NumberFormat /U (sq m) /C 1 /D 100 /SS () >>] >>`;
  annots.push(
    add(
      `<< /Type /Annot /Subtype /Line /IT /LineDimension ${common} /NM (trial-dimension) /Rect [${rect.join(" ")}] /L [${p0.join(" ")} ${p1.join(" ")}] ` +
        `/LE [/Butt /Butt] /Cap true /CP /Top /Contents ${utf16(text)} /C [${BLUE}] /BS << /W 0.75 /S /S >> /Measure ${measure} /AP << /N ${ref(ap)} >> >>`,
    ),
  );
}

// 4. For comparison: the text box as Vellum writes it today ("?" for the five).
textBox([60, 380, 60 + widthOf(TEXT, 11, true) + 16, 410], TEXT, true);

// The page: labels saying what each should read, in plain ASCII so they read in any app
// whatever happens to Symbol.
const labels = [
  [60, 540, 14, "Vellum: Symbol font trial (29 November 2026)"],
  [60, 520, 9, "Each red or blue item is an annotation. Open this file in Acrobat, Edge and Bluebeam; then edit the top text box in one of them."],
  [60, 478, 9, "1. Text box using Symbol for five characters. Should read: ... Delta = 12 mm, R = 4.7 k-Omega; span greater-or-equal 3 m, load less-or-equal 5 kN, cover not-equal 20 mm"],
  [60, 418, 9, "2. The same text box as Vellum writes it today, for comparison: those five characters show as \"?\"."],
  [360, 336, 9, "3. Callout. Should read: Check Delta h less-or-equal 25 mm here"],
  [80, 190, 9, "4. Dimension at 1:100 (has a /Measure). Its value should read: Delta = 11.29 m"],
];
const content = labels.map(([x, y, s, t]) => `0 g ${textOps(t, x, y, s)}`).join("\n");
const contents = add(stream("<<", content + "\n"));
objects[0] = `<< /Type /Catalog /Pages 2 0 R >>`;
objects[1] = `<< /Type /Pages /Kids [${page} 0 R] /Count 1 >>`;
objects[page - 1] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << ${fonts} >> /Contents ${ref(contents)} /Annots [${annots.map(ref).join(" ")}] >>`;
const all = objects;

// ---------------------------------------------------------------- the file

const parts = [Buffer.from("%PDF-1.7\n%\xe2\xe3\xcf\xd3\n", "latin1")];
let at = parts[0].length;
const offsets = [];
all.forEach((o, i) => {
  offsets.push(at);
  const head = Buffer.from(`${i + 1} 0 obj\n`, "latin1");
  const chunk = typeof o === "string" ? Buffer.concat([head, Buffer.from(o + "\nendobj\n", "latin1")]) : Buffer.concat([head, Buffer.from(o.dict + " >>\nstream\n", "latin1"), o.bytes, Buffer.from("\nendstream\nendobj\n", "latin1")]);
  parts.push(chunk);
  at += chunk.length;
});
let xref = `xref\n0 ${all.length + 1}\n0000000000 65535 f \n`;
for (const o of offsets) xref += `${String(o).padStart(10, "0")} 00000 n \n`;
xref += `trailer\n<< /Size ${all.length + 1} /Root 1 0 R >>\nstartxref\n${at}\n%%EOF\n`;
parts.push(Buffer.from(xref, "latin1"));

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, Buffer.concat(parts));
console.log(`wrote ${out}`);
