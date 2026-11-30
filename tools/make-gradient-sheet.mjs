// A test drawing for the gradient fix (0.2.1 scope, L1; review items 13 and 27): three A3
// sheets whose notes give gradients as ratios ("RAMP 1:12", "FALLS 1:40") in the corner where
// title blocks live, which is where Vellum looks for the scale. Each sheet says at its top
// what Vellum should find. Dependency-free: writes the PDF itself, text in Helvetica so PDFium
// reads it as text.
//
//   node tools/make-gradient-sheet.mjs [out.pdf]   (default test-files/gradient-notes.pdf)
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const out = resolve(process.argv[2] ?? "test-files/gradient-notes.pdf");
const W = 1191, H = 842; // A3 landscape, points

const esc = (s) => s.replace(/[\\()]/g, (c) => "\\" + c);
const text = (x, y, size, s) => `BT /F1 ${size} Tf ${x} ${y} Td (${esc(s)}) Tj ET`;
const bold = (x, y, size, s) => `BT /F2 ${size} Tf ${x} ${y} Td (${esc(s)}) Tj ET`;
const rect = (x, y, w, h) => `${x} ${y} ${w} ${h} re S`;
const line = (pts) => pts.map(([x, y], i) => `${x} ${y} ${i ? "l" : "m"}`).join(" ") + " S";

/** The notes box and title block, bottom right (inside Vellum's title-block zone). */
function corner(notes, scaleText, dwg) {
  const ops = ["0 0 0 RG 0 0 0 rg 0.8 w"];
  // Notes, above the title block.
  ops.push(rect(851, 200, 320, 230), bold(863, 410, 10, "GENERAL NOTES"));
  notes.forEach((n, i) => ops.push(text(863, 388 - i * 18, 9, n)));
  // Title block.
  ops.push(rect(851, 20, 320, 170));
  ops.push(line([[851, 150], [1171, 150]]), line([[851, 110], [1171, 110]]), line([[851, 70], [1171, 70]]), line([[1011, 20], [1011, 110]]));
  ops.push(bold(863, 165, 12, "GRADIENT TEST SHEET"), text(863, 128, 9, "DRAWING: ACCESS RAMP, GENERAL ARRANGEMENT"));
  ops.push(text(863, 92, 7, "SCALE"), bold(863, 78, 11, scaleText));
  ops.push(text(1023, 92, 7, "DRAWING NO."), bold(1023, 78, 11, dwg));
  ops.push(text(863, 52, 7, "SHEET SIZE"), bold(863, 36, 11, "A3"));
  ops.push(text(1023, 52, 7, "REVISION"), bold(1023, 36, 11, "P1"));
  return ops;
}

/** A ramp in section across the drawing area: no ratios, only lengths. */
function ramp() {
  return [
    "0.2 0.2 0.2 RG 1.2 w",
    line([[80, 300], [260, 300], [700, 410], [820, 410]]),
    "0.6 w",
    line([[80, 280], [820, 280]]),
    line([[260, 300], [260, 280]]),
    line([[700, 410], [700, 280]]),
    text(450, 372, 10, "RAMP"),
    text(430, 262, 9, "5280"),
    text(708, 340, 9, "440"),
    line([[260, 270], [700, 270]]),
  ];
}

const notes = [
  "1. ACCESS RAMP 1:12 MAX GRADIENT.",
  "2. PAVING FALLS 1:40 TO CHANNEL DRAIN.",
  "3. CROSSFALL 1:50 ACROSS FOOTPATH.",
  "4. HANDRAILS BOTH SIDES OF THE RAMP.",
  "5. ALL DIMENSIONS IN MILLIMETRES.",
];

const pages = [
  {
    say: [
      "Sheet 1 of 3. Vellum should find NO scale on this sheet.",
      "The title block says AS SHOWN, and every ratio in the notes is a gradient (ramp, falls, crossfall).",
      "Before the fix, one of the gradients was taken as the sheet's scale.",
    ],
    ops: [...ramp(), ...corner(notes, "AS SHOWN", "GT-001")],
  },
  {
    say: [
      "Sheet 2 of 3. Vellum should find the title block's scale: one to a hundred.",
      "The same notes, with a real scale in the title block. The labelled scale wins over the gradients.",
    ],
    ops: [...ramp(), ...corner(notes, "1:100 @A3", "GT-002")],
  },
  {
    say: [
      "Sheet 3 of 3. Vellum should find NO scale on this sheet.",
      "The ratio after RAMP in the view title along the bottom reads as the ramp's gradient, and the title",
      "block says AS SHOWN. Where it's unclear, no scale beats a wrong one. Before the fix, the ratio was taken.",
    ],
    // Along the bottom, inside the title-block zone: before the fix, taken as the scale.
    ops: [...ramp(), text(560, 100, 11, "SECTION A-A THROUGH RAMP 1:20"), ...corner(["1. ALL DIMENSIONS IN MILLIMETRES."], "AS SHOWN", "GT-003")],
  },
];

// ---------------------------------------------------------------------------------------------
// The PDF: catalog 1, page tree 2, fonts 3 and 4, then a content stream and a page per sheet.
const objs = [];
const set = (n, body) => (objs[n] = body);
set(3, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
set(4, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
const kids = [];
pages.forEach((p, i) => {
  const content = 5 + i * 2, page = content + 1;
  const head = ["0.75 0.1 0.1 rg", ...p.say.map((s, j) => (j ? text(40, H - 40 - j * 16, 10, s) : bold(40, H - 40, 12, s)))];
  const body = [...head, ...p.ops].join("\n");
  set(content, `<< /Length ${Buffer.byteLength(body, "latin1")} >>\nstream\n${body}\nendstream`);
  set(page, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${content} 0 R >>`);
  kids.push(`${page} 0 R`);
});
set(1, "<< /Type /Catalog /Pages 2 0 R >>");
set(2, `<< /Type /Pages /Kids [${kids.join(" ")}] /Count ${kids.length} >>`);

let pdf = "%PDF-1.7\n%\xE2\xE3\xCF\xD3\n";
const offsets = [];
for (let n = 1; n < objs.length; n++) {
  offsets[n] = Buffer.byteLength(pdf, "latin1");
  pdf += `${n} 0 obj\n${objs[n]}\nendobj\n`;
}
const xref = Buffer.byteLength(pdf, "latin1");
pdf += `xref\n0 ${objs.length}\n0000000000 65535 f \n`;
for (let n = 1; n < objs.length; n++) pdf += `${String(offsets[n]).padStart(10, "0")} 00000 n \n`;
pdf += `trailer\n<< /Size ${objs.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, Buffer.from(pdf, "latin1"));
console.log(`wrote ${out}`);
