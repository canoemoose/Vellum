#!/usr/bin/env node
// Writes src/lib/markup/symbolFont.ts: which characters the standard Symbol font draws that
// WinAnsi lacks, each with its byte in Symbol's built-in encoding, and Symbol's widths
// (docs/0.2.2-scope.md, B, D1; decision 9: every character Symbol has and WinAnsi doesn't).
// Run again only if a source changes; the output is committed and nothing reads the sources at
// run or test time.
//
//   node tools/make-symbol-table.mjs
//
// Sources, none typed by hand:
// - The encodings: lopdf's copies of the PDF specification's tables (ISO 32000-1, annex D:
//   Symbol's built-in encoding, by glyph name, and WinAnsiEncoding), and its copy of the Adobe
//   Glyph List (glyph name to Unicode), from the cargo registry at the version Cargo.lock pins.
//   lopdf's glyph list keeps one Unicode value per name, where Adobe's gives some names two:
//   Delta is U+2206 (increment) and U+0394 (the Greek letter people type), Omega U+2126 (ohm)
//   and U+03A9, mu U+00B5 and U+03BC. The Greek one is its "...greek" name (Deltagreek), so a
//   name also takes that name's value.
// - The widths: the advance widths of Windows' Symbol (C:\Windows\Fonts\symbol.ttf), scaled to
//   1/1000 em. Like Arial's for Helvetica (fonts.ts), they were made to Adobe's Symbol metrics;
//   checked against the AFM values the trial used (spikes/symbol-font: Delta 612, Omega 768,
//   greaterequal, lessequal and notequal 549), and src-tauri/tests/symbol_font.rs checks every
//   one against how far PDFium's own Symbol advances.
//
// Left out: private-use code points (Symbol's bracket and brace pieces, the sans-serif and serif
// copyright, registered and trademark signs, the Apple logo), which nobody types.

import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "src", "lib", "markup", "symbolFont.ts");

// ---------------------------------------------------------------- lopdf's tables

const lock = readFileSync(join(root, "src-tauri", "Cargo.lock"), "utf8");
const version = /name = "lopdf"\r?\nversion = "([^"]+)"/.exec(lock)?.[1];
if (!version) throw new Error("lopdf not found in Cargo.lock");
const registry = join(process.env.CARGO_HOME ?? join(homedir(), ".cargo"), "registry", "src");
const lopdf = readdirSync(registry)
  .map((d) => join(registry, d, `lopdf-${version}`, "src", "encodings"))
  .find((d) => existsSync(d));
if (!lopdf) throw new Error(`lopdf ${version} is not in ${registry}: build src-tauri once first`);

/** Glyph name to Unicode values (lopdf's glyph list). */
const unicodeOf = new Map();
for (const m of readFileSync(join(lopdf, "glyphnames.rs"), "utf8").matchAll(/^\s*0x([0-9a-f]+) = \[([^\]]+)\];/gm)) {
  const cp = parseInt(m[1], 16);
  for (const name of m[2].split(",").map((s) => s.trim())) unicodeOf.set(name, [...(unicodeOf.get(name) ?? []), cp]);
}

/** An encoding as 256 glyph names (null where it has none). */
function encoding(name) {
  const src = readFileSync(join(lopdf, "mappings.rs"), "utf8");
  const at = src.indexOf(`pub const ${name}: CodedCharacterSet = [`);
  if (at < 0) throw new Error(`${name} not in lopdf`);
  const body = src.slice(src.indexOf("[", at) + 1, src.indexOf("];", at));
  const names = [...body.matchAll(/None|Some\(Glyph::(\w+)\)/g)].map((m) => m[1] ?? null);
  if (names.length !== 256) throw new Error(`${name}: ${names.length} entries`);
  return names;
}

const symbol = encoding("SYMBOL_ENCODING");
const winAnsi = new Set(encoding("WIN_ANSI_ENCODING").flatMap((n) => (n ? unicodeOf.get(n) ?? [] : [])));

// ---------------------------------------------------------------- symbol.ttf's widths

const ttf = readFileSync(process.env.SYMBOL_TTF ?? "C:/Windows/Fonts/symbol.ttf");
const u16 = (o) => ttf.readUInt16BE(o), u32 = (o) => ttf.readUInt32BE(o), i16 = (o) => ttf.readInt16BE(o);
const tables = {};
for (let i = 0; i < u16(4); i++) tables[ttf.toString("latin1", 12 + i * 16, 16 + i * 16)] = u32(20 + i * 16);
const unitsPerEm = u16(tables.head + 18);
const hMetrics = u16(tables.hhea + 34);
let cmap = 0;
for (let i = 0; i < u16(tables.cmap + 2); i++) {
  const r = tables.cmap + 4 + i * 8;
  if (u16(r) === 3 && u16(r + 2) === 0) cmap = tables.cmap + u32(r + 4); // Windows, symbol
}
if (!cmap || u16(cmap) !== 4) throw new Error("symbol.ttf has no format 4 symbol cmap");
/** The glyph for a byte: a symbol font maps byte b at U+F000 + b. */
function glyph(b) {
  const c = 0xf000 + b, segs = u16(cmap + 6) / 2;
  const ends = cmap + 14, starts = ends + segs * 2 + 2, deltas = starts + segs * 2, offsets = deltas + segs * 2;
  for (let s = 0; s < segs; s++) {
    const start = u16(starts + 2 * s);
    if (c > u16(ends + 2 * s) || c < start) continue;
    const ro = u16(offsets + 2 * s);
    if (!ro) return (c + i16(deltas + 2 * s)) & 0xffff;
    const g = u16(offsets + 2 * s + ro + 2 * (c - start));
    return g ? (g + i16(deltas + 2 * s)) & 0xffff : 0;
  }
  return 0;
}
const width = (b) => Math.round((u16(tables.hmtx + 4 * Math.min(glyph(b), hMetrics - 1)) * 1000) / unitsPerEm);

// ---------------------------------------------------------------- the table

/**
 * Where lopdf's glyph list (which merges TeX's names into Adobe's) differs from the Adobe Glyph
 * List for a Symbol glyph: Symbol's heart and diamond are the black suits (AGL: heart 2665,
 * diamond 2666, where lopdf has the white ones); bracerightmid and arrowvertex are pieces for
 * building tall braces and arrows (AGL: private use, F8FD and F8E6), not ‖ and ↕.
 */
const AGL = { heart: [0x2665], diamond: [0x2666], bracerightmid: [], arrowvertex: [] };
const greekLetter = (cp) => cp >= 0x0391 && cp <= 0x03c9;
const pua = (cp) => cp >= 0xe000 && cp <= 0xf8ff;
const entries = []; // [unicode, byte, glyph name]
const missing = [];
for (let b = 0; b < 256; b++) {
  const name = symbol[b];
  if (!name) continue;
  const own = AGL[name] ?? unicodeOf.get(name) ?? [];
  // Delta's U+2206 also as U+0394, and so on (the header): only a Greek letter, and only for a
  // name that isn't one already (question's "questiongreek" is the Greek semicolon).
  const greek = own.some(greekLetter) ? [] : (unicodeOf.get(`${name}greek`) ?? []).filter(greekLetter);
  const cps = [...own, ...greek];
  if (!cps.length && !(name in AGL)) missing.push(name);
  for (const cp of new Set(cps)) if (!pua(cp) && !winAnsi.has(cp) && glyph(b)) entries.push([cp, b, name]);
}
if (missing.length) console.warn(`no Unicode value for ${missing.join(", ")}`);
entries.sort((a, b) => a[0] - b[0]);
const used = [...new Set(entries.map((e) => e[1]))].sort((a, b) => a - b);

const hex = (v, n) => "0x" + v.toString(16).padStart(n, "0");
const lines = [
  "// Generated by tools/make-symbol-table.mjs; don't edit. The characters the standard Symbol font",
  "// draws that WinAnsi lacks, by Unicode value: its byte in Symbol's built-in encoding and its",
  "// width in 1/1000 em, with Symbol's glyph name. Sources: the tool's header.",
  "",
  "export const SYMBOL_CHARS: readonly (readonly [codePoint: number, byte: number, width: number, glyph: string])[] = [",
  ...entries.map(([cp, b, name]) => `  [${hex(cp, 4)}, ${hex(b, 2)}, ${width(b)}, "${name}"], // ${String.fromCodePoint(cp)}`),
  "];",
  "",
];
writeFileSync(out, lines.join("\n"));
console.log(`wrote ${out}: ${entries.length} characters on ${used.length} of Symbol's glyphs`);
