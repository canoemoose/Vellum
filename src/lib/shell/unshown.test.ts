// The properties bar marks a text box holding characters other PDF apps show as "?", as it's
// typed (the roadmap's 0.2.1 list: "say so as it's typed").

import { describe, expect, it } from "vitest";
import { unshownChars, unshownTip } from "./save";
import type { Markup } from "../markup/base";

const meta = { author: "T", created: "2026-11-28T00:00:00Z", modified: "2026-11-28T00:00:00Z" };
const box = (text: string, kind = "textbox") => ({ id: kind, page: 0, kind, text, meta }) as unknown as Markup;

describe("unshownChars", () => {
  it("finds what a text box or callout draws that neither WinAnsi nor Symbol has, each once", () => {
    expect(unshownChars([box("Ø 25 ✓ ≥ 20 ΔT ★ ✓")])).toEqual(["✓", "★"]);
    // Symbol writes these since 0.2.2 (docs/0.2.2-scope.md, B, D3).
    expect(unshownChars([box("Ø 25 ≥ 20 ΔT Δ, αβγ ∞ √ → ≈")])).toEqual([]);
    expect(unshownChars([box("Door D01 été – 50%", "callout")])).toEqual([]);
  });

  it("leaves out notes and text markups, whose text isn't drawn, and counts a text stamp's lines", () => {
    expect(unshownChars([box("Δ", "note"), box("Δ", "textmark")])).toEqual([]);
    const stamp = { id: "s", page: 0, kind: "stamp", content: { type: "text", label: "APPROVED Ω", sub: "Dvořák, Δ" }, meta } as unknown as Markup;
    expect(unshownChars([stamp])).toEqual(["ř"]);
  });

  it("says what other apps will show, briefly", () => {
    expect(unshownTip(["Δ"])).toBe('Other PDF apps will show Δ as "?". Vellum goes on showing it as typed.');
    expect(unshownTip(["a", "b", "c", "d", "e", "f"])).toContain("a b c d e …");
  });
});
