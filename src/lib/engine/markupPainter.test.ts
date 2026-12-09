// The overlay draws text as the file writes it (docs/0.2.2-scope.md, B, D1): what goes in the
// standard Symbol font is drawn a character at a time where Symbol's widths put it, so the rest
// of the line lands where it does in the saved appearance.

import { describe, expect, it } from "vitest";
import { paintOps } from "./markupPainter";
import type { TextOp } from "../markup/ops";
import { HELVETICA, textWidth } from "../markup/fonts";

/** A canvas that records what text it was asked to draw, where, and in what font. */
function recorder(measure: (t: string) => number = () => 0) {
  const drawn: [string, number, string][] = [];
  const ctx = new Proxy(
    { font: "", fillText: (t: string, x: number) => drawn.push([t, x, ctx.font]), measureText: (t: string) => ({ width: measure(t) }) } as Record<string, unknown> & { font: string },
    { get: (o, k) => (k in o ? o[k as string] : () => {}), set: (o, k, v) => ((o[k as string] = v), true) },
  );
  return { ctx: ctx as unknown as CanvasRenderingContext2D, drawn };
}

const op = (line: string, offset = 0): TextOp => ({ t: "text", lines: [line], origin: [0, 0], dir: [1, 0], size: 10, leading: 12, colour: [0, 0, 0], clip: null, face: HELVETICA, offsets: [offset] });

describe("painting text", () => {
  it("draws Symbol's characters one by one at Symbol's widths, the rest of the line after them", () => {
    const { ctx, drawn } = recorder();
    paintOps(ctx, [op("span ≥≠ 3 m", 4)], [1, 0, 0, 1, 0, 0]);
    const at = 4 + textWidth("span ", 10);
    expect(drawn.map((d) => d[0])).toEqual(["span ", "≥", "≠", " 3 m"]);
    expect(drawn[0][1]).toBe(4);
    expect(drawn[1][1]).toBeCloseTo(at);
    expect(drawn[2][1]).toBeCloseTo(at + 5.49);
    expect(drawn[3][1]).toBeCloseTo(at + 2 * 5.49);
    // Symbol's characters in the screen's Times, regular; the rest in the text's face.
    expect(drawn[1][2]).toContain("Times New Roman");
    expect(drawn[1][2]).not.toMatch(/bold|italic/);
    expect(drawn[0][2]).toContain("Arial");
    expect(drawn[3][2]).toContain("Arial");
  });

  it("moves Symbol's characters along when a character neither font has is drawn wider than its '?'", () => {
    // "✓" is "?" in the file (5.56 at 10 pt) but the screen draws the tick, here 9 wide.
    const { ctx, drawn } = recorder((t) => (t === "✓ " ? 9 + 2.78 : 0));
    paintOps(ctx, [op("✓ ΔT")], [1, 0, 0, 1, 0, 0]);
    expect(drawn.map((d) => d[0])).toEqual(["✓ ", "Δ", "T"]);
    const shift = 9 - 5.56;
    expect(drawn[1][1]).toBeCloseTo(textWidth("? ", 10) + shift);
    expect(drawn[2][1]).toBeCloseTo(textWidth("? ", 10) + 6.12 + shift);
  });

  it("draws a line without them in one go, as before", () => {
    const { ctx, drawn } = recorder();
    paintOps(ctx, [op("Check 25 °C ± 2")], [1, 0, 0, 1, 0, 0]);
    expect(drawn).toEqual([["Check 25 °C ± 2", 0, expect.stringContaining("Arial")]]);
  });
});
