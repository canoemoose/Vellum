// Restyling the selection from the properties bar: a change to what a markup already has is no
// change at all (docs/review-full.md, 74), decided per markup so the rest of a selection still
// changes (65).

import { beforeEach, describe, expect, it } from "vitest";
import { installFakes, openViewer } from "./testkit";
import { MarkupTool } from "./markupTool";
import { MarkupDoc } from "./markupDoc";
import { type LineEnd, type Markup, type Style, DEFAULT_TEXT, applyStyle, arrowEnds, defaultStyle } from "../markup/types";

beforeEach(installFakes);

const meta = { author: "Tester", created: "2026-11-15T10:00:00Z", modified: "2026-11-15T10:00:00Z" };
const rect = (id: string, style: Partial<Style> = {}): Markup => ({ id, page: 0, kind: "rect", rect: [100, 100, 200, 160], style: { ...defaultStyle("rect"), ...style }, meta }) as Markup;
const text = (id: string): Markup => ({ id, page: 0, kind: "text", rect: [100, 200, 300, 240], text: "Hello", textStyle: { ...DEFAULT_TEXT }, style: defaultStyle("text"), meta }) as Markup;

const arrow = (id: string, ends: [LineEnd, LineEnd]): Markup => ({ id, page: 0, kind: "arrow", from: [100, 300], to: [300, 300], style: { ...defaultStyle("arrow"), ends }, meta }) as Markup;

/** A tab holding `ms` as saved (not dirty, nothing to undo), all of them selected. */
async function setup(ms: Markup[]) {
  const { v } = await openViewer([{ w: 600, h: 400 }]);
  v.setZoom(1);
  v.centreOn(0, 300, 200);
  const doc = new MarkupDoc();
  const t = new MarkupTool(v, { styleFor: (k) => defaultStyle(k), textStyle: () => DEFAULT_TEXT, author: () => "Tester", onChange: () => {} });
  t.attach(doc);
  doc.history.adopt(ms);
  doc.saved = doc.markups;
  t.select(ms.map((m) => m.id));
  return { doc, t };
}

describe("a restyle that changes nothing (docs/review-full.md, 74)", () => {
  it("records no undo step, doesn't re-date the markup and doesn't dirty the tab", async () => {
    const { doc, t } = await setup([rect("a")]);
    const was = doc.markups[0];
    expect(t.restyle({ width: was.style.width })).toBe(false);
    expect(t.restyle({ stroke: [...was.style.stroke] })).toBe(false);
    expect(doc.markups[0]).toBe(was);
    expect(doc.history.canUndo).toBe(false);
    expect(doc.dirty).toBe(false);
  });

  it("nor does a slider dragged away and let go where it started", async () => {
    const { doc, t } = await setup([rect("a", { opacity: 0.6 })]);
    const was = doc.markups[0];
    t.preview({ opacity: 0.3 });
    expect(doc.markups[0].style.opacity).toBe(0.3);
    t.preview({ opacity: 0.6 });
    expect(t.restyle({ opacity: 0.6 })).toBe(false);
    expect(doc.markups[0]).toBe(was);
    expect(doc.markups[0].meta.modified).toBe(meta.modified);
    expect(doc.history.canUndo).toBe(false);
    expect(doc.dirty).toBe(false);
  });

  it("compares a style as it's read: an older markup's missing fill opacity is its opacity", async () => {
    const old = rect("a", { opacity: 0.7 });
    delete (old.style as Partial<Style>).fillOpacity;
    const { doc, t } = await setup([old]);
    expect(t.restyle({ fillOpacity: 0.7 })).toBe(false);
    expect(doc.history.canUndo).toBe(false);
  });

  it("nor a text style set to what the box already has", async () => {
    const { doc, t } = await setup([text("x")]);
    expect(t.restyle({}, { size: DEFAULT_TEXT.size, colour: [...DEFAULT_TEXT.colour] })).toBe(false);
    expect(doc.history.canUndo).toBe(false);
    expect(t.restyle({}, { size: 14 })).toBe(true);
    expect(doc.history.canUndo).toBe(true);
  });

  it("is per markup: the one that already has it stays as it was, the rest change in one step (65)", async () => {
    const { doc, t } = await setup([rect("a", { width: 3 }), rect("b", { width: 1 })]);
    const a = doc.byId("a");
    expect(t.restyle({ width: 3 })).toBe(true);
    expect(doc.byId("a")).toBe(a);
    expect(doc.byId("b")!.style.width).toBe(3);
    expect(doc.byId("b")!.meta.modified).not.toBe(meta.modified);
    t.undo();
    expect(doc.byId("b")!.style.width).toBe(1);
    expect(doc.history.canUndo).toBe(false);
  });
});

describe("one end of several arrows (docs/review-full.md, 64)", () => {
  it("changing Head changes only the heads: each arrow keeps its own tail", async () => {
    const { doc, t } = await setup([arrow("a", ["dot", "open"]), arrow("b", ["bar", "open"]), arrow("c", ["none", "open"])]);
    expect(t.restyle({ end: { at: 1, to: "filled" } })).toBe(true);
    expect(["a", "b", "c"].map((id) => arrowEnds(doc.byId(id)!.style))).toEqual([["dot", "filled"], ["bar", "filled"], ["none", "filled"]]);
    // And Tail only the tails.
    t.restyle({ end: { at: 0, to: "slash" } });
    expect(["a", "b", "c"].map((id) => arrowEnds(doc.byId(id)!.style))).toEqual([["slash", "filled"], ["slash", "filled"], ["slash", "filled"]]);
  });

  it("never makes an arrow a line: one whose tail is None keeps its head when None is chosen", async () => {
    const { doc, t } = await setup([arrow("a", ["dot", "open"]), arrow("b", ["none", "open"])]);
    t.restyle({ end: { at: 1, to: "none" } });
    expect(arrowEnds(doc.byId("a")!.style)).toEqual(["dot", "none"]);
    expect(arrowEnds(doc.byId("b")!.style)).toEqual(["none", "open"]);
  });

  it("a tool's remembered style takes the end into its own ends, never stores the patch", () => {
    const s = applyStyle({ ...defaultStyle("arrow"), ends: ["dot", "open"] }, { end: { at: 1, to: "bar" } });
    expect(s.ends).toEqual(["dot", "bar"]);
    expect("end" in s).toBe(false);
  });
});
