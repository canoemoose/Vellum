// Characters WinAnsi lacks, written through the standard Symbol font (docs/0.2.2-scope.md, B,
// D1; decision 9): the table, splitting lines into runs, widths in wrapping and alignment, and
// the appearance's operators and fonts in every kind that writes text.

import { describe, expect, it } from "vitest";
import { type Face, HELVETICA, inSymbol, runs, textWidth, wrap } from "./fonts";
import { SYMBOL_CHARS } from "./symbolFont";
import { type Markup, type TextStyle, DEFAULT_TEXT, defaultStyle } from "./types";
import { type TextOp, opsFor } from "./ops";
import { toContent } from "./pdf";
import { toSpec } from "./spec";
import { kindOf } from "./kinds";

const A4 = { quarterTurns: 0, bbox: [0, 0, 595, 842] as [number, number, number, number] };
const meta = { author: "", created: "2026-12-09T12:00:00.000Z", modified: "2026-12-09T12:00:00.000Z" };
const box = (text: string, t: Partial<TextStyle> = {}, kind: "text" | "callout" = "text"): Markup =>
  ({
    id: "t", page: 0, kind, rect: [100, 100, 400, 160], text, textStyle: { ...DEFAULT_TEXT, ...t }, style: defaultStyle(kind), meta,
    ...(kind === "callout" ? { tip: [50, 50], elbow: null } : {}),
  }) as unknown as Markup;
const bold: Face = { family: "helvetica", bold: true, italic: false };
const byte = (ch: string) => SYMBOL_CHARS.find((e) => e[0] === ch.codePointAt(0))?.[1];
const width = (ch: string) => SYMBOL_CHARS.find((e) => e[0] === ch.codePointAt(0))?.[2];

describe("Symbol's characters", () => {
  it("are found by the Greek letters people type, and by the look-alike signs", () => {
    // Δ and Ω as typed (Greek), and as the increment and ohm signs; μ as the Greek letter.
    expect([byte("Δ"), byte("∆"), byte("Ω"), byte("Ω"), byte("μ")]).toEqual([0x44, 0x44, 0x57, 0x57, 0x6d]);
    // The trial's five (spikes/symbol-font), with Adobe's widths.
    expect([byte("≥"), byte("≤"), byte("≠")]).toEqual([0xb3, 0xa3, 0xb9]);
    expect([width("Δ"), width("Ω"), width("≥"), width("≤"), width("≠")]).toEqual([612, 768, 549, 549, 549]);
    expect([byte("∞"), byte("√"), byte("∑"), byte("∠"), byte("≈"), byte("→"), byte("∴")]).toEqual([0xa5, 0xd6, 0xe5, 0xd0, 0xbb, 0xae, 0x5c]);
  });

  it("covers the whole Greek alphabet, upper and lower case", () => {
    for (let c = 0x391; c <= 0x3c9; c++) {
      // No capital final sigma in Unicode; then the accented capitals and lower case, which aren't in Symbol.
      if (c === 0x3a2 || (c > 0x3a9 && c < 0x3b1)) continue;
      expect(inSymbol(String.fromCodePoint(c)), c.toString(16)).toBe(true);
    }
  });

  it("leaves to the text's own font what WinAnsi has, and has nothing private or WinAnsi's", () => {
    // ±, ×, ÷, °, µ (micro), ², ½ are WinAnsi: Helvetica draws them, as before.
    for (const ch of "±×÷°µ²½-'\";?") expect(inSymbol(ch), ch).toBe(false);
    // Neither font: a tick, Czech, CJK.
    for (const ch of "✓ř中") expect(inSymbol(ch), ch).toBe(false);
    for (const [cp] of SYMBOL_CHARS) expect(cp >= 0xe000 && cp <= 0xf8ff, cp.toString(16)).toBe(false);
    // Symbol's construction pieces aren't typed characters.
    expect(inSymbol("‖")).toBe(false);
    expect(inSymbol("↕")).toBe(false);
    // Its heart is the black suit.
    expect(inSymbol("♥")).toBe(true);
  });
});

describe("runs", () => {
  it("splits a line where it changes font, each run starting where the last ends", () => {
    const r = runs("span ≥ 3 m", 10);
    expect(r.map((x) => [x.symbol, x.text])).toEqual([[false, "span "], [true, "≥"], [false, " 3 m"]]);
    expect(r[1].bytes).toEqual([0xb3]);
    expect(r[1].at).toBeCloseTo(textWidth("span ", 10));
    expect(r[2].at).toBeCloseTo(textWidth("span ", 10) + 5.49);
    // What neither font has stays "?" in the text's font, in its run.
    expect(runs("ΔT ✓", 10).map((x) => [x.symbol, x.bytes])).toEqual([[true, [0x44]], [false, [0x54, 0x20, 0x3f]]]);
  });

  it("measures Symbol's characters at Symbol's widths, whatever the face", () => {
    expect(textWidth("Δ", 10)).toBeCloseTo(6.12);
    expect(textWidth("Δ", 10, bold)).toBeCloseTo(6.12);
    expect(textWidth("Ω≥", 10, { family: "courier", bold: false, italic: true })).toBeCloseTo(13.17);
    // Before: every one counted as Helvetica's "?" (556).
    expect(textWidth("αβγ", 10)).toBeCloseTo((631 + 549 + 411) / 100);
  });

  it("wraps by them", () => {
    // Twelve arrows (987 each) at 10 pt are 118 pt: they break at 100 pt after ten.
    const lines = wrap("→".repeat(12), 100, 10, HELVETICA);
    expect(lines.map((l) => [...l].length)).toEqual([10, 2]);
  });
});

describe("appearances", () => {
  const textOp = (m: Markup) => opsFor(m).find((o) => o.t === "text") as TextOp;

  it("switch to /Symb for its characters and back, and name it as a font", () => {
    const c = toContent(A4, opsFor(box("span ≥ 3 m, Δh")));
    expect(c.ops).toContain(["(span ) Tj", "/Symb 10 Tf", "(\\263) Tj", "/Helv 10 Tf", "( 3 m, ) Tj", "/Symb 10 Tf", "(D) Tj", "/Helv 10 Tf", "(h) Tj"].join("\n"));
    expect(c.fonts).toEqual({ Helv: "Helvetica", Symb: "Symbol" });
  });

  it("start each line in the text's font", () => {
    const c = toContent(A4, opsFor(box("Δ\nok", { family: "times", bold: true })));
    const after = c.ops.slice(c.ops.indexOf("(D) Tj"));
    expect(after).toMatch(/^\(D\) Tj\n[^\n]+Tm\n\/TiBo 10 Tf\n\(ok\) Tj/);
    expect(c.fonts).toEqual({ TiBo: "Times-Bold", Symb: "Symbol" });
  });

  it("escape Symbol's byte for ∴, a backslash", () => {
    expect(toContent(A4, opsFor(box("∴ x"))).ops).toContain("(\\\\) Tj");
  });

  it("are as before for text with none of them", () => {
    const c = toContent(A4, opsFor(box("Check this bolt, 25 °C ± 2")));
    expect(c.fonts).toEqual({ Helv: "Helvetica" });
    expect(c.ops).toContain("(Check this bolt, 25 \\260C \\261 2) Tj");
    expect(c.ops).not.toContain("Symb");
  });

  it("centre and right-align by Symbol's widths", () => {
    const inner = 300 - 2 * (4 + 1);
    const w = 3 * 6.12;
    expect(textOp(box("ΔΔΔ", { align: "center" })).offsets[0]).toBeCloseTo((inner - w) / 2);
    expect(textOp(box("ΔΔΔ", { align: "right" })).offsets[0]).toBeCloseTo(inner - w);
  });

  it("are written by a callout, a text stamp and a dimension's value too", () => {
    const callout = toSpec(box("Check Δh ≤ 25 mm", {}, "callout"), A4);
    expect(callout.appearance.fonts.Symb).toBe("Symbol");
    expect(callout.contents).toBe("Check Δh ≤ 25 mm");

    const stamp = { id: "s", page: 0, kind: "stamp", rect: [100, 100, 260, 150], content: { type: "text", label: "Ω check", sub: "α = 0.5, β ≥ 2", colour: [0, 0, 1] }, signature: false, style: kindOf("stamp").defaultStyle(), meta } as unknown as Markup;
    const s = toSpec(stamp, A4);
    expect(s.appearance.fonts.Symb).toBe("Symbol");
    expect(s.appearance.ops).toContain("(W) Tj"); // Ω, in the upper-cased label
    expect(s.appearance.ops).toContain("(a) Tj"); // α, in the second line

    // A dimension's value is numbers and units, which WinAnsi has: the same text operation and
    // the same writing, shown by a value with a Δ in it.
    const dim = { id: "d", page: 0, kind: "measureLength", style: kindOf("measureLength").defaultStyle(), meta, scale: 100, userUnit: 1, fmt: { units: "m", decimals: 2 }, labelSize: 8, from: [100, 300], to: [400, 300], offset: 0, ends: "bar", font: "helvetica" } as unknown as Markup;
    const ops = opsFor(dim).map((o) => (o.t === "text" ? { ...o, lines: o.lines.map((l) => `Δ = ${l}`) } : o));
    const c = toContent(A4, ops);
    expect(c.fonts.Symb).toBe("Symbol");
    expect(c.ops).toMatch(/\/Symb 8 Tf\n\(D\) Tj\n\/Helv 8 Tf\n\( = /);
  });
});
