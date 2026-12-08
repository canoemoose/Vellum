// Keys pressed while a markup is being dragged (docs/review-full.md, 31): undo, redo, delete,
// nudge, cut and paste wait for the drag to end, and a tab switch mid-drag finishes the drag in
// the tab it was in, as one undo step.

import { beforeEach, describe, expect, it } from "vitest";
import { installFakes, openViewer } from "./testkit";
import { MarkupTool, type Mods } from "./markupTool";
import { MarkupDoc } from "./markupDoc";
import { type Markup, type MarkupOf, DEFAULT_TEXT, defaultStyle } from "../markup/types";
import type { Viewer } from "./viewer";

beforeEach(installFakes);

const none: Mods = { shift: false, ctrl: false, alt: false };
const meta = { author: "Tester", created: "2026-11-15T10:00:00Z", modified: "2026-11-15T10:00:00Z" };
const rect = (id: string): Markup => ({ id, page: 0, kind: "rect", rect: [100, 100, 200, 160], style: defaultStyle("rect"), meta }) as Markup;

async function setup() {
  const { v } = await openViewer([{ w: 600, h: 400 }]);
  v.setZoom(1);
  v.centreOn(0, 300, 200);
  const doc = new MarkupDoc();
  const t = new MarkupTool(v, { styleFor: (k) => defaultStyle(k), textStyle: () => DEFAULT_TEXT, author: () => "Tester", onChange: () => {} });
  t.attach(doc);
  t.addMarkups([rect("a")]);
  // Something to undo before the drag: a change of weight.
  t.restyle({ width: 4 });
  return { v, doc, t };
}

const scr = (v: Viewer, x: number, y: number): [number, number] => v.pageToScreen(0, x, y)!;
const rectOf = (doc: MarkupDoc) => (doc.byId("a") as MarkupOf<"rect">).rect;

/** Press on the rectangle's left edge and drag it 40 pt right, without letting go. */
function startDrag(t: MarkupTool, v: Viewer) {
  const [sx, sy] = scr(v, 100, 130);
  expect(t.down(sx, sy, 1, none)).toBe(true);
  for (let k = 1; k <= 4; k++) t.move(...scr(v, 100 + 10 * k, 130), none);
  expect(t.active).toBe(true);
  return () => t.up(...scr(v, 140, 130), none);
}

describe("keys during a drag (docs/review-full.md, 31)", () => {
  it("Ctrl+Z waits: the drag's move isn't undone under it, nor the step before", async () => {
    const { v, doc, t } = await setup();
    const end = startDrag(t, v);
    t.undo();
    expect(doc.byId("a")!.style.width).toBe(4);
    t.move(...scr(v, 150, 130), none);
    end();
    expect(rectOf(doc)[0]).toBeCloseTo(150, 6);
    // Two steps to undo: the move, then the weight.
    t.undo();
    expect(rectOf(doc)[0]).toBeCloseTo(100, 6);
    expect(doc.byId("a")!.style.width).toBe(4);
    t.undo();
    expect(doc.byId("a")!.style.width).not.toBe(4);
  });

  it("Delete, nudge, cut, redo and paste refuse while the button is down", async () => {
    const { v, doc, t } = await setup();
    t.copy();
    const end = startDrag(t, v);
    expect(t.deleteSelection()).toBe(false);
    expect(t.nudge(5, 0)).toBe(false);
    expect(t.cut()).toBe(false);
    expect(await t.paste("centre")).toBe(false);
    t.redo();
    end();
    expect(doc.markups.map((m) => m.id)).toEqual(["a"]);
    expect(rectOf(doc)[0]).toBeCloseTo(140, 6);
    // Once let go, they work again.
    expect(t.deleteSelection()).toBe(true);
    expect(doc.markups).toEqual([]);
  });

  it("[ and ] wait too: the selection isn't turned mid-drag, nor the view", async () => {
    const { v } = await openViewer([{ w: 600, h: 400 }]);
    v.setZoom(1);
    v.centreOn(0, 300, 200);
    const doc = new MarkupDoc();
    const t = new MarkupTool(v, { styleFor: (k) => defaultStyle(k), textStyle: () => DEFAULT_TEXT, author: () => "Tester", onChange: () => {} });
    t.attach(doc);
    const square = [[100, 100], [200, 100], [200, 160], [100, 160]] as [number, number][];
    t.addMarkups([{ id: "a", page: 0, kind: "polygon", vertices: square, style: defaultStyle("polygon"), meta } as Markup]);
    t.select(["a"]);
    const end = startDrag(t, v);
    expect(t.turnBy(90)).toBe(true); // handled: the view doesn't turn instead
    end();
    const moved = (doc.byId("a") as MarkupOf<"polygon">).vertices;
    // The drag took the left edge 40 pt right, and nothing turned it.
    expect(moved.map(([x, y]) => [Math.round(x), Math.round(y)])).toEqual([[140, 100], [200, 100], [200, 160], [140, 160]]);
    t.undo(); // one step: the drag
    expect((doc.byId("a") as MarkupOf<"polygon">).vertices).toEqual(square);
  });

  it("a tab switch mid-drag finishes the drag in its own tab, as one undo step", async () => {
    const { v, doc, t } = await setup();
    startDrag(t, v);
    const other = new MarkupDoc();
    t.attach(other);
    expect(t.active).toBe(false);
    expect(other.markups).toEqual([]);
    t.attach(doc);
    expect(rectOf(doc)[0]).toBeCloseTo(140, 6);
    t.undo();
    expect(rectOf(doc)[0]).toBeCloseTo(100, 6);
    expect(doc.byId("a")!.style.width).toBe(4);
  });
});
