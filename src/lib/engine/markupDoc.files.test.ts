// Phase 7b: annotations already in the file in a tab's model and on the canvas. Reading them in
// without an undo step, the lock (who may edit what), lifting (hidden in PDFium once changed),
// what a save writes for them, and finding them again after a save. Also phase 7a's leftovers
// in the tool: text markups aren't copied, and nudging one records nothing.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installFakes, openViewer } from "./testkit";
import type { Viewer } from "./viewer";
import { MarkupTool, type Mods } from "./markupTool";
import { MarkupDoc } from "./markupDoc";
import { type Markup, type MarkupOf, DEFAULT_TEXT, defaultStyle } from "../markup/types";
import { toSpec } from "../markup/spec";
import type { Frame } from "../markup/pdf";
import { type FileAnnot, type FromFile, type PageAnnots, fromFile } from "../markup/fileAnnots";

beforeEach(installFakes);
afterEach(() => vi.useRealTimers());

const none: Mods = { shift: false, ctrl: false, alt: false };
const F: Frame = { quarterTurns: 0, bbox: [0, 0, 600, 400] };
const meta = (author: string) => ({ author, created: "2026-11-14T09:00:00.000Z", modified: "2026-11-14T09:00:00.000Z" });

const rect = (id: string, author: string, at = 100): Markup =>
  ({ id, page: 0, kind: "rect", rect: [at, 100, at + 50, 150], style: defaultStyle("rect"), meta: meta(author) }) as Markup;

/** As annot_read gives it back: Vellum's own (with its entry) or, with `vellum` false, another app's. */
function annot(m: Markup, index: number, vellum = true, nm: string | null = m.id): FileAnnot {
  const s = toSpec(m, F);
  return {
    index, subtype: s.subtype, nm, rect: s.rect, flags: 4, colour: s.colour ?? null, interior: s.interior ?? null, opacity: null,
    borderWidth: s.borderWidth ?? null, dash: null, cloud: null, line: s.line ?? null, lineEnds: s.lineEnds ?? null, vertices: s.vertices ?? null,
    ink: s.ink ?? null, quadPoints: s.quadPoints ?? null, callout: null, inset: s.inset ?? null, intent: null, contents: s.contents ?? null,
    author: s.author ?? null, modified: s.modified ?? null, created: s.created ?? null, defaultAppearance: null, defaultStyle: null,
    quadding: null, name: null, rotate: null, vellum: vellum ? (s.vellum ?? null) : null, measured: false,
  };
}

const read = (annots: FileAnnot[]): FromFile[] => fromFile({ page: 0, frame: F, annots } as PageAnnots, new Set());

async function setup(author = "Matt James", onUnlockAsk?: (id: string) => void) {
  const { v } = await openViewer([{ w: 600, h: 400 }]);
  v.setZoom(1);
  v.centreOn(0, 300, 200);
  const doc = new MarkupDoc();
  doc.author = author;
  doc.frames.set(0, F);
  const lifted: string[][] = [];
  const t = new MarkupTool(v, { styleFor: (k) => defaultStyle(k), textStyle: () => DEFAULT_TEXT, author: () => author, onChange: () => {}, onLift: (ids) => lifted.push(ids), onUnlockAsk });
  t.attach(doc);
  return { v, doc, t, lifted };
}

const scr = (v: Viewer, x: number, y: number): [number, number] => v.pageToScreen(0, x, y)!;
function drag(t: MarkupTool, v: Viewer, a: [number, number], b: [number, number]) {
  const [sx, sy] = scr(v, ...a), [ex, ey] = scr(v, ...b);
  t.down(sx, sy, 1, none);
  for (let k = 1; k <= 4; k++) t.move(sx + ((ex - sx) * k) / 4, sy + ((ey - sy) * k) / 4, none);
  t.up(ex, ey, none);
}
function click(t: MarkupTool, v: Viewer, a: [number, number]) {
  const [sx, sy] = scr(v, ...a);
  t.down(sx, sy, 1, none);
  t.up(sx, sy, none);
}

describe("reading the file in", () => {
  it("adds its annotations without an undo step, in every state of the history", async () => {
    const { doc, t, v } = await setup();
    t.setTool("rect");
    drag(t, v, [300, 300], [350, 350]);
    t.setTool("select");
    expect(doc.history.canUndo).toBe(true);
    doc.adoptFile(read([annot(rect("mine", "Matt James"), 0), annot(rect("theirs", "Pat", 200), 1, false)]));
    expect(doc.markups.map((m) => m.id).sort()).toEqual(["mine", "theirs", doc.markups.find((m) => !["mine", "theirs"].includes(m.id))!.id].sort());
    expect(doc.saved.map((m) => m.id)).toEqual(["mine", "theirs"]);
    // Undoing the drawn rectangle leaves the file's annotations where they are.
    t.undo();
    expect(doc.markups.map((m) => m.id)).toEqual(["mine", "theirs"]);
    expect(doc.dirty).toBe(false);
    expect(doc.changes()).toEqual([]);
  });

  it("leaves unchanged annotations to PDFium, and lifts Vellum's own notes at once", async () => {
    const { doc } = await setup();
    const note = { id: "n", page: 0, kind: "note", at: [400, 100], text: "Hi", style: defaultStyle("note"), meta: meta("Matt James") } as Markup;
    doc.adoptFile(read([annot(rect("r", "Pat"), 0, false), annot(note, 1)]));
    expect(doc.overlayDraws(doc.byId("r")!)).toBe(false);
    // A saved note is drawn by the overlay at a fixed size on screen, so it's lifted on reading.
    expect(doc.toLift()).toEqual([{ page: 0, nms: ["n"], indices: [] }]);
    expect(doc.overlayDraws(doc.byId("n")!)).toBe(true);
    expect(doc.toLift()).toEqual([]);
    // The page's render in PDFium now lacks the note: its preview mustn't be kept on disk.
    expect(doc.hasHidden(0)).toBe(true);
    expect(doc.hasHidden(1)).toBe(false);
  });

  it("lifts Vellum's own text at once when the file can only draw it as question marks", async () => {
    const { doc } = await setup();
    const box = (id: string, text: string) => ({ id, page: 0, kind: "text", rect: [100, 100, 220, 140], text, textStyle: { size: 10, colour: [0, 0, 0] }, style: defaultStyle("text"), meta: meta("Matt James") }) as Markup;
    // Another app's (not exact) stays PDFium's, as does plain text.
    // Saved since 0.2.2, Δ and ≥ are in Symbol in its appearance (docs/0.2.2-scope.md, B):
    // PDFium draws them. A tick still only "?": lifted.
    doc.adoptFile(read([annot(box("plain", "25 °C ± 2"), 0), annot(box("delta", "Δ ≥ 5"), 1), annot(box("theirs", "Ω"), 2, false), annot(box("tick", "Done ✓"), 3)]));
    expect(doc.toLift()).toEqual([{ page: 0, nms: ["tick"], indices: [] }]);
    expect(doc.overlayDraws(doc.byId("delta")!)).toBe(false);
    expect(doc.overlayDraws(doc.byId("plain")!)).toBe(false);
  });

  it('still lifts Δ in a markup saved before Symbol, whose appearance has "?" for it', async () => {
    const { doc } = await setup();
    const box = (id: string, text: string) => ({ id, page: 0, kind: "text", rect: [100, 100, 220, 140], text, textStyle: { size: 10, colour: [0, 0, 0] }, style: defaultStyle("text"), meta: meta("Matt James") }) as Markup;
    const old = (m: Markup, index: number): FileAnnot => {
      const a = annot(m, index);
      const e = JSON.parse(a.vellum!);
      delete e.sym; // as 0.2.1 wrote it
      return { ...a, vellum: JSON.stringify(e) };
    };
    doc.adoptFile(read([old(box("delta", "Δ ≥ 5"), 0), old(box("plain", "25 °C"), 1)]));
    expect(doc.toLift()).toEqual([{ page: 0, nms: ["delta"], indices: [] }]);
    expect(doc.overlayDraws(doc.byId("delta")!)).toBe(true);
  });
});

describe("pictures of the page (thumbnails, the mini map)", () => {
  it("paints only the markups PDFium doesn't draw, never thinner than a pixel", async () => {
    const { doc, t, v } = await setup();
    doc.adoptFile(read([annot(rect("inFile", "Pat", 400), 0, false)]));
    t.setTool("rect");
    drag(t, v, [100, 100], [200, 200]);
    t.setTool("select");
    // A recording context: every stroke with the line width it was drawn at, and its transform.
    const strokes: { width: number; scale: number }[] = [];
    const state: Record<string, unknown> = {};
    let scale = 1;
    const ctx = new Proxy(state, {
      get: (o, k) =>
        k === "setTransform" ? (a: number) => { scale = a; }
        : k === "stroke" ? () => { strokes.push({ width: o.lineWidth as number, scale }); }
        : k in o ? o[k as string] : () => {},
      set: (o, k, val) => ((o[k as string] = val), true),
    }) as unknown as CanvasRenderingContext2D;
    // A thumbnail a tenth of the page's size: the drawn rectangle only (the file's own is in
    // PDFium's picture already), its 1.5 pt line widened to a whole pixel.
    t.paintMarkups(ctx, 0, [0.1, 0, 0, 0.1, 0, 0]);
    expect(strokes).toHaveLength(1);
    expect(strokes[0].width * strokes[0].scale).toBeCloseTo(1, 6);
    expect(scale).toBe(1); // left as the identity
    // Other pages: nothing.
    strokes.length = 0;
    t.paintMarkups(ctx, 1, [0.1, 0, 0, 0.1, 0, 0]);
    expect(strokes).toHaveLength(0);
    // At full size the line keeps its own weight.
    t.paintMarkups(ctx, 0, [4, 0, 0, 4, 0, 0]);
    expect(strokes[0].width).toBeGreaterThan(0.25);
    expect(strokes[0].width * 4).toBeGreaterThan(1);
  });
});

describe("the lock", () => {
  // docs/edit-lock-brief.md, 2: locked, what came with the file can be picked (to find it, copy
  // it, and unlock from it) but not changed; your own Vellum markups stay free throughout.
  it("lets you pick anything, and change only your own Vellum markups, while locked", async () => {
    const { doc, t, v } = await setup();
    doc.adoptFile(read([annot(rect("mine", "Matt James"), 0), annot(rect("theirs", "Pat", 200), 1), annot(rect("other app", "Matt James", 300), 2, false)]));
    click(t, v, [125, 100]);
    expect([...doc.selection]).toEqual(["mine"]);
    click(t, v, [225, 100]);
    expect([...doc.selection]).toEqual(["theirs"]);
    expect(t.selectionLocked).toBe(true);
    click(t, v, [325, 100]);
    expect([...doc.selection]).toEqual(["other app"]);
    // From the list too; but not deleted from it, nor by Delete, cut, a nudge or a restyle.
    t.select(["theirs"]);
    expect([...doc.selection]).toEqual(["theirs"]);
    const before = doc.byId("theirs");
    t.removeMarkup("theirs");
    expect(t.deleteSelection(), "delete").toBe(false);
    expect(t.nudge(10, 0), "nudge").toBe(false);
    t.restyle({ stroke: [0, 0, 1] });
    t.cut();
    expect(doc.byId("theirs")).toBe(before);
    expect(doc.history.canUndo).toBe(false);
    // Unlocked, everything changes.
    doc.unlocked = true;
    t.select(["theirs"]);
    expect(t.selectionLocked).toBe(false);
    expect(t.deleteSelection()).toBe(true);
    expect(doc.byId("theirs")).toBeUndefined();
  });

  it("changes only the free ones of a mixed selection", async () => {
    const { doc, t } = await setup();
    doc.adoptFile(read([annot(rect("mine", "Matt James"), 0), annot(rect("theirs", "Pat", 200), 1)]));
    t.select(["mine", "theirs"]);
    t.restyle({ stroke: [0, 0, 1] });
    expect(doc.byId("mine")!.style.stroke).toEqual([0, 0, 1]);
    expect(doc.byId("theirs")!.style.stroke).not.toEqual([0, 0, 1]);
    t.deleteSelection();
    expect(doc.byId("mine")).toBeUndefined();
    expect(doc.byId("theirs")).toBeDefined();
  });

  it("leaves it out of a marquee and select all", async () => {
    const { doc, t, v } = await setup();
    doc.adoptFile(read([annot(rect("mine", "Matt James"), 0), annot(rect("theirs", "Pat", 200), 1)]));
    const [ax, ay] = scr(v, 80, 60), [bx, by] = scr(v, 280, 180);
    expect(t.down(ax, ay, 1, none)).toBe(false);
    t.marqueeDown(ax, ay, none);
    t.move(bx, by, none);
    t.up(bx, by, none);
    expect([...doc.selection]).toEqual(["mine"]);
    t.clearSelection();
    t.selectAllOnPage(0);
    expect([...doc.selection]).toEqual(["mine"]);
  });

  it("asks to unlock when it's dragged, and leaves it where it was, still selected", async () => {
    const asked: string[] = [];
    const { doc, t, v } = await setup("Matt James", (id) => asked.push(id));
    doc.adoptFile(read([annot(rect("theirs", "Pat", 200), 1)]));
    const before = doc.byId("theirs");
    drag(t, v, [225, 100], [325, 200]);
    expect(asked).toEqual(["theirs"]);
    expect(doc.byId("theirs")).toBe(before);
    expect([...doc.selection]).toEqual(["theirs"]);
    // A plain click picks it and asks nothing.
    click(t, v, [225, 100]);
    expect(asked).toEqual(["theirs"]);
  });

  it("asks to unlock from the padlock on its selection, and only from a locked one", async () => {
    const asked: string[] = [];
    const { doc, t, v } = await setup("Matt James", (id) => asked.push(id));
    doc.adoptFile(read([annot(rect("mine", "Matt James"), 0), annot(rect("theirs", "Pat", 200), 1)]));
    t.select(["theirs"]);
    const at = t.lockBadgeAt(doc.byId("theirs")!)!;
    // Beside the box's top-right corner as shown.
    const corner = scr(v, 250, 100);
    expect(at[0]).toBeGreaterThan(corner[0]);
    expect(at[1]).toBeLessThan(corner[1]);
    t.down(at[0], at[1], 1, none);
    t.up(at[0], at[1], none);
    expect(asked).toEqual(["theirs"]);
    expect([...doc.selection]).toEqual(["theirs"]);
    // Off the page's edge, it's still there to click.
    doc.adoptFile(read([annot(rect("edge", "Pat", 560), 2)]));
    t.select(["edge"]);
    const off = t.lockBadgeAt(doc.byId("edge")!)!;
    expect(off[0]).toBeGreaterThan(scr(v, 600, 0)[0]);
    t.down(off[0], off[1], 1, none);
    t.up(off[0], off[1], none);
    expect(asked).toEqual(["theirs", "edge"]);
    t.select(["theirs"]);
    // Unlocked, there's no padlock: the same click is on nothing.
    doc.unlocked = true;
    t.down(at[0], at[1], 1, none);
    t.up(at[0], at[1], none);
    expect(asked).toEqual(["theirs", "edge"]);
  });

  it("never covers what you made in this session, even once it's saved", async () => {
    const { doc, t, v } = await setup("");
    t.setTool("rect");
    drag(t, v, [300, 300], [350, 350]);
    t.setTool("select");
    const id = doc.markups[0].id;
    doc.hideAfterSave();
    doc.markSaved();
    doc.reread([{ page: 0, frame: F, annots: [annot(doc.byId(id)!, 0)] }]);
    expect(doc.files.get(id)).toMatchObject({ index: 0, nm: id, exact: true });
    t.clearSelection();
    click(t, v, [325, 300]);
    expect([...doc.selection]).toEqual([id]);
  });

  it("keeps the Symbol flag of a saved markup when the file is read again", async () => {
    const { doc, t, v } = await setup("");
    t.setTool("rect");
    drag(t, v, [300, 300], [350, 350]);
    const id = doc.markups[0].id;
    doc.hideAfterSave();
    doc.markSaved();
    const a = annot(doc.byId(id)!, 0);
    const sym = { ...a, vellum: JSON.stringify({ ...JSON.parse(a.vellum!), sym: 1 }) };
    doc.reread([{ page: 0, frame: F, annots: [sym] }]);
    expect(doc.files.get(id)?.symbol).toBe(true);
    // By position too (no /NM).
    doc.reread([{ page: 0, frame: F, annots: [{ ...sym, nm: null }] }]);
    expect(doc.files.get(id)?.symbol).toBe(true);
  });
});

describe("lifting", () => {
  it("hides one in PDFium as a drag starts, and draws it on the overlay from then on", async () => {
    const { doc, t, v, lifted } = await setup();
    doc.unlocked = true;
    doc.adoptFile(read([annot(rect("theirs", "Pat"), 3, false, null)]));
    const id = doc.markups[0].id;
    expect(id).toBe("file-p0-a3");
    click(t, v, [125, 100]);
    expect(lifted).toEqual([]); // merely selected: PDFium keeps drawing it
    drag(t, v, [125, 100], [145, 120]);
    expect(lifted).toEqual([[id]]);
    // The app lifts what onLift names: no /NM, so by position.
    expect(doc.toLift([id])).toEqual([{ page: 0, nms: [], indices: [3] }]);
    expect(doc.overlayDraws(doc.byId(id)!)).toBe(true);
    // Saving replaces it in place, found by position, and gives it an /NM.
    const [c] = doc.changes();
    expect(c).toMatchObject({ op: "replace", spec: { nm: id, at: 3 } });
  });

  it("hides whatever changed or went, after a restyle, a nudge or a delete", async () => {
    const { doc, t } = await setup();
    doc.unlocked = true;
    doc.adoptFile(read([annot(rect("a", "Pat"), 0, false), annot(rect("b", "Pat", 200), 1, false), annot(rect("c", "Pat", 300), 2, false)]));
    t.select(["a"]);
    t.restyle({ width: 4 });
    t.select(["b"]);
    t.nudge(5, 0);
    t.select(["c"]);
    t.deleteSelection();
    expect(doc.toLift()).toEqual([{ page: 0, nms: ["a", "b", "c"], indices: [] }]);
    expect(doc.changes().map((c) => c.op)).toEqual(["replace", "replace", "delete"]);
  });
});

describe("annotations Vellum can't redraw", () => {
  it("move, keeping their own look, and can't be restyled or copied", async () => {
    const { doc, t, v } = await setup();
    doc.unlocked = true;
    const att: FileAnnot = { ...annot(rect("x", "Pat"), 5, false, null), subtype: "FileAttachment", rect: [100, 250, 120, 300] };
    doc.adoptFile(read([att]));
    const m = doc.markups[0] as MarkupOf<"foreign">;
    expect(m.kind).toBe("foreign");
    drag(t, v, [110, 125], [140, 105]);
    const moved = doc.byId(m.id) as MarkupOf<"foreign">;
    expect(moved.moved).toEqual([30, -20]);
    t.restyle({ stroke: [0, 1, 0] });
    expect((doc.byId(m.id) as MarkupOf<"foreign">).style).toEqual(m.style);
    expect(t.copy()).toBe(false);
    // Moved 30 right and 20 up the page: in user space (y up) that's +30, +20.
    expect(doc.changes()).toEqual([{ op: "move", page: 0, nm: m.id, at: 5, dx: 30, dy: 20, modified: expect.any(String) }]);
    // Saved, then moved again: only the new distance.
    doc.hideAfterSave();
    doc.markSaved();
    doc.reread([{ page: 0, frame: F, annots: [{ ...att, rect: [130, 270, 150, 320] }] }]);
    expect(doc.hidden.has(m.id)).toBe(false);
    t.select([m.id]);
    t.nudge(10, 0);
    const again = (doc.byId(m.id) as MarkupOf<"foreign">).moved[0] - 30;
    expect(again).toBeGreaterThan(0);
    expect(doc.changes()).toMatchObject([{ op: "move", at: 5, dx: again, dy: 0 }]);
  });
});

describe("an annotation Vellum can't redraw, deleted and saved (review 0.2.0, 7)", () => {
  it("can't be brought back by undo, so a later save writes no grey box", async () => {
    const { doc, t } = await setup();
    doc.unlocked = true;
    const att: FileAnnot = { ...annot(rect("x", "Pat"), 0, false), subtype: "FileAttachment" };
    doc.adoptFile(read([att, annot(rect("y", "Pat", 300), 1, false)]));
    t.select(["y"]);
    t.nudge(5, 0);
    t.select(["x"]);
    t.deleteSelection();
    expect(doc.changes().map((c) => c.op)).toEqual(["replace", "delete"]);
    doc.hideAfterSave();
    doc.markSaved();
    expect(doc.dirty).toBe(false);
    // Undo takes back the deletion and the nudge, but not the attachment, which is gone from the file.
    t.undo();
    expect(doc.markups.map((m) => m.id)).toEqual(["y"]);
    t.undo();
    expect(doc.markups.map((m) => m.id)).toEqual(["y"]);
    expect(doc.changes().map((c) => c.op)).toEqual(["replace"]);
  });

  it("is never written as an addition, whatever brings it back", async () => {
    const { doc } = await setup();
    const att: FileAnnot = { ...annot(rect("x", "Pat"), 0, false), subtype: "FileAttachment" };
    doc.adoptFile(read([att]));
    const m = doc.markups[0];
    doc.saved = [];
    expect(doc.changes()).toEqual([]);
    expect(m.kind).toBe("foreign");
  });
});

describe("after a save", () => {
  it("keeps the overlay drawing what it drew, hidden again by /NM, and finds the rest by order", async () => {
    const { doc, t } = await setup();
    doc.unlocked = true;
    // Two without /NM; the first is deleted, the second left alone; a third (named) is changed.
    doc.adoptFile(read([annot(rect("p", "Pat"), 0, false, null), annot(rect("q", "Pat", 200), 2, false, null), annot(rect("r", "Pat", 300), 4, false)]));
    const [p, q] = ["file-p0-a0", "file-p0-a2"];
    t.select([p]);
    t.deleteSelection();
    t.select(["r"]);
    t.nudge(5, 0);
    doc.toLift();
    const hide = doc.hideAfterSave();
    // r was replaced with its id as /NM; q was never touched, so PDFium draws it.
    expect([...hide]).toEqual([[0, ["r"]]]);
    expect(doc.stale).toBe(true);
    // A save straight away must wait for the file to be read again: positions have moved.
    doc.markSaved();
    t.select([q]);
    t.nudge(5, 0);
    expect(() => doc.changes()).toThrow();
    doc.reread([{ page: 0, frame: F, annots: [{ ...annot(rect("q", "Pat", 200), 0, false, null) }, { ...annot(doc.byId("r")!, 1) }] }]);
    expect(doc.files.get(q)).toMatchObject({ index: 0, nm: null });
    expect(doc.files.get("r")).toMatchObject({ index: 1, nm: "r", exact: true });
    expect(doc.files.has(p)).toBe(false);
    expect(doc.changes()).toMatchObject([{ op: "replace", spec: { nm: q, at: 0 } }]);
  });

  it("leaves edits made while the save was under way unsaved (review 0.2.0, 1)", async () => {
    const { doc, t, v } = await setup();
    t.setTool("rect");
    drag(t, v, [300, 300], [350, 350]);
    const first = doc.markups[0].id;
    // The save works out its changes from this list...
    const written = doc.markups;
    expect(doc.changes().map((c) => c.op)).toEqual(["add"]);
    // ...and, while it writes and reopens the file, another rectangle is drawn and the first moved.
    drag(t, v, [100, 100], [150, 150]);
    t.setTool("select");
    t.select([first]);
    t.nudge(5, 0);
    const hide = doc.hideAfterSave(written);
    doc.markSaved(written);
    // Only what was written is hidden again in the reopened file and counted as saved.
    expect([...hide]).toEqual([[0, [first]]]);
    expect(doc.saved).toBe(written);
    expect(doc.dirty).toBe(true);
    doc.reread([{ page: 0, frame: F, annots: [annot(written[0], 0)] }]);
    // The next save writes both: the new rectangle and the move.
    expect(doc.changes().map((c) => c.op).sort()).toEqual(["add", "replace"]);
  });
});

describe("the file's annotations read in mid-edit (review 0.2.0, 3)", () => {
  const theirs = () => read([annot(rect("theirs", "Pat", 400), 0, false)]);
  const ids = (doc: MarkupDoc) => doc.markups.map((m) => m.id);

  it("keeps them in the undo step of a text box typed into meanwhile", async () => {
    const { doc, t, v } = await setup();
    t.setTool("text");
    click(t, v, [100, 100]);
    const box = doc.markups[0].id;
    t.setText("Loose");
    doc.adoptFile(theirs());
    t.setText("Loose bolt");
    t.finishText();
    expect(ids(doc)).toEqual([box, "theirs"]);
    // Undoing the box leaves the file's annotation: saving now would change nothing.
    t.undo();
    expect(ids(doc)).toEqual(["theirs"]);
    expect(doc.changes()).toEqual([]);
  });

  it("records no step for a text box opened, left untyped, while they arrive", async () => {
    const { doc, t, v } = await setup();
    t.setTool("text");
    click(t, v, [100, 100]);
    t.setText("Note");
    t.finishText();
    doc.markSaved();
    t.setTool("select");
    const box = doc.markups[0];
    (t as unknown as { startText(id: string, isNew: boolean): void }).startText(box.id, false);
    doc.adoptFile(theirs());
    t.finishText();
    expect(doc.byId(box.id)).toBe(box);
    expect(doc.dirty).toBe(false);
  });

  it("keeps them through a drag that was under way", async () => {
    const { doc, t, v } = await setup();
    t.setTool("rect");
    drag(t, v, [100, 100], [150, 150]);
    t.setTool("select");
    const mine = doc.markups[0].id;
    const [sx, sy] = scr(v, 125, 100);
    t.down(sx, sy, 1, none);
    t.move(sx + 20, sy + 20, none);
    doc.adoptFile(theirs());
    t.move(sx + 40, sy + 40, none);
    t.up(sx + 40, sy + 40, none);
    expect(ids(doc)).toEqual([mine, "theirs"]);
    t.undo();
    expect(ids(doc)).toEqual([mine, "theirs"]);
    t.undo();
    expect(ids(doc)).toEqual(["theirs"]);
    expect(doc.changes()).toEqual([]);
  });

  it("keeps them through a resize that was under way", async () => {
    const { doc, t, v } = await setup();
    t.setTool("rect");
    drag(t, v, [100, 100], [150, 150]);
    t.setTool("select");
    const mine = doc.markups[0].id;
    const [sx, sy] = scr(v, 150, 150);
    t.down(sx, sy, 1, none);
    t.move(sx + 20, sy + 20, none);
    doc.adoptFile(theirs());
    t.move(sx + 40, sy + 40, none);
    t.up(sx + 40, sy + 40, none);
    expect(ids(doc)).toEqual([mine, "theirs"]);
    t.undo();
    expect(ids(doc)).toEqual([mine, "theirs"]);
  });

  it("keeps them through a style preview that was showing", async () => {
    const { doc, t, v } = await setup();
    t.setTool("rect");
    drag(t, v, [100, 100], [150, 150]);
    t.setTool("select");
    const mine = doc.markups[0].id;
    t.select([mine]);
    t.preview({ width: 5 });
    doc.adoptFile(theirs());
    t.preview({ width: 6 });
    expect(ids(doc)).toEqual([mine, "theirs"]);
    t.restyle({ width: 6 });
    expect(ids(doc)).toEqual([mine, "theirs"]);
    t.undo();
    expect(ids(doc)).toEqual([mine, "theirs"]);
    expect(doc.byId(mine)!.style.width).not.toBe(6);
  });
});

describe("unlocked, only what changed is touched (review 20)", () => {
  it("a press and release on a grip, without moving, changes nothing and lifts nothing", async () => {
    const { doc, t, v, lifted } = await setup();
    doc.unlocked = true;
    doc.adoptFile(read([annot(rect("theirs", "Pat"), 0, false)]));
    click(t, v, [125, 100]);
    expect([...doc.selection]).toEqual(["theirs"]);
    click(t, v, [150, 150]); // its corner grip
    expect(doc.changed(doc.byId("theirs")!)).toBe(false);
    expect(doc.toLift()).toEqual([]);
    expect(lifted).toEqual([]);
    expect(doc.history.canUndo).toBe(false);
    expect(doc.dirty).toBe(false);
  });

  it("a drag touches only the markups that moved: a text markup in the selection stays as it came", async () => {
    const { doc, t, v, lifted } = await setup();
    doc.unlocked = true;
    const hl = { id: "hl", page: 0, kind: "textmark", variant: "highlight", quads: [[[300, 300], [400, 300], [300, 310], [400, 310]]], text: "x", style: defaultStyle("textmark"), meta: meta("Pat") } as Markup;
    doc.adoptFile(read([annot(rect("theirs", "Pat"), 0, false), annot(hl, 1)]));
    t.select(["theirs", "hl"]);
    drag(t, v, [100, 112], [120, 132]); // its left edge, between grips
    expect(doc.changed(doc.byId("theirs")!)).toBe(true);
    expect(doc.changed(doc.byId("hl")!)).toBe(false);
    expect(lifted).toEqual([["theirs"]]);
    expect(doc.changes().map((c) => ("spec" in c ? c.spec.nm : c.nm))).toEqual(["theirs"]);
  });
});

describe("phase 7a leftovers", () => {
  it("doesn't copy text markups, and nudging one records no undo step", async () => {
    const { doc, t } = await setup();
    const hl = { id: "h", page: 0, kind: "textmark", variant: "highlight", quads: [[[100, 100], [200, 100], [100, 110], [200, 110]]], text: "x", style: defaultStyle("textmark"), meta: meta("Matt James") } as Markup;
    t.addMarkups([hl]);
    const steps = () => (doc.history as unknown as { past: unknown[] }).past.length;
    const before = steps();
    expect(t.nudge(5, 0)).toBe(false);
    expect(steps()).toBe(before);
    expect(t.copy()).toBe(false);
    expect(t.canPaste).toBe(false);
  });
});

describe("read-only annotations (/F 64)", () => {
  // Matt, 9 December 2026: as Acrobat, Foxit and PDF-XChange do, one with the ReadOnly flag can
  // be selected (its box, nothing else) but never changed, lifted or rewritten, locked or not.
  // AutoCAD's "SHX Text" squares are the case met: invisible, no /AP, /Rect sometimes inverted.
  function shx(index: number, nm: string | null = null): FileAnnot {
    return {
      ...annot(rect("shx", "AutoCAD SHX Text"), index, false, nm),
      subtype: "Square", rect: [175, 35, 25, 52], flags: 64, colour: null, interior: null, borderWidth: 0, dash: null, inset: null,
      contents: "LIGHTING BAR 1", author: "AutoCAD SHX Text",
    };
  }
  /** On its box's left edge (user x 25, y 35 to 52: page y 348 to 365). */
  const edge: [number, number] = [25, 356];

  for (const unlocked of [false, true]) {
    describe(unlocked ? "unlocked" : "locked", () => {
      it("is selected by a click, with its box normalised, and no padlock or grips", async () => {
        const asked: string[] = [];
        const { doc, t, v } = await setup("Matt James", (id) => asked.push(id));
        doc.unlocked = unlocked;
        doc.adoptFile(read([shx(0)]));
        const m = doc.markups[0];
        expect(doc.files.get(m.id)?.readOnly).toBe(true);
        expect(m.kind).toBe("rect");
        expect((m as MarkupOf<"rect">).rect).toEqual([25, 348, 175, 365]);
        click(t, v, edge);
        expect([...doc.selection]).toEqual([m.id]);
        expect(t.isReadOnly(m)).toBe(true);
        expect(t.selectionReadOnly).toBe(true);
        // Nothing to offer: no bar, no padlock to click.
        expect(t.selectionLocked).toBe(true);
        expect(t.selectedChangeable()).toEqual([]);
        expect(t.hasPadlock(m)).toBe(false);
        const at = t.lockBadgeAt(m)!;
        t.down(at[0], at[1], 1, none);
        t.up(at[0], at[1], none);
        expect(asked).toEqual([]);
        // A grip's place does nothing either: the top-left corner, pressed and pulled.
        drag(t, v, [25, 348], [5, 330]);
        expect(doc.byId(m.id)).toBe(m);
        expect(asked).toEqual([]);
      });

      it("doesn't move when dragged, and asks nothing", async () => {
        const asked: string[] = [];
        const { doc, t, v, lifted } = await setup("Matt James", (id) => asked.push(id));
        doc.unlocked = unlocked;
        doc.adoptFile(read([shx(0)]));
        const m = doc.markups[0];
        drag(t, v, edge, [125, 200]);
        expect(asked).toEqual([]);
        expect(lifted.flat()).toEqual([]);
        expect(doc.byId(m.id)).toBe(m);
        expect([...doc.selection]).toEqual([m.id]);
        expect(doc.history.canUndo).toBe(false);
        // A double-click asks nothing either.
        const [sx, sy] = scr(v, ...edge);
        t.down(sx, sy, 2, none);
        t.up(sx, sy, none);
        expect(asked).toEqual([]);
      });

      it("can't be deleted, cut, copied, nudged, restyled or turned", async () => {
        const { doc, t } = await setup();
        doc.unlocked = unlocked;
        doc.adoptFile(read([shx(0)]));
        const m = doc.markups[0];
        t.select([m.id]);
        t.removeMarkup(m.id);
        expect(t.deleteSelection(), "delete").toBe(false);
        expect(t.nudge(10, 0), "nudge").toBe(false);
        expect(t.restyle({ stroke: [0, 0, 1], width: 3 }), "restyle").toBe(false);
        t.turnBy(90);
        expect(t.copy(), "copy").toBe(false);
        t.cut();
        expect(doc.byId(m.id)).toBe(m);
        expect(doc.history.canUndo).toBe(false);
        expect(doc.dirty).toBe(false);
      });

      it("is left out of a marquee and select all", async () => {
        const { doc, t, v } = await setup();
        doc.unlocked = unlocked;
        doc.adoptFile(read([shx(0)]));
        const [ax, ay] = scr(v, 5, 330), [bx, by] = scr(v, 200, 380);
        t.marqueeDown(ax, ay, none);
        t.move(bx, by, none);
        t.up(bx, by, none);
        expect([...doc.selection]).toEqual([]);
        t.selectAllOnPage(0);
        expect([...doc.selection]).toEqual([]);
      });

      it("is never lifted, drawn on the overlay or written by a save", async () => {
        const { doc } = await setup();
        doc.unlocked = unlocked;
        doc.adoptFile(read([shx(0)]));
        const m = doc.markups[0];
        expect(doc.toLift([m.id])).toEqual([]);
        expect(doc.toLift()).toEqual([]);
        expect(doc.hidden.size).toBe(0);
        expect(doc.overlayDraws(m)).toBe(false);
        // Even if something changed it behind the tool's back, a save leaves it alone.
        doc.history.replace(doc.markups.map((x) => (x.id === m.id ? { ...x, style: { ...x.style, width: 2 } } : x)));
        expect(doc.toLift()).toEqual([]);
        expect(doc.changes()).toEqual([]);
        doc.history.replace(doc.markups.filter((x) => x.id !== m.id));
        expect(doc.changes()).toEqual([]);
      });
    });
  }

  it("stays read-only after a save reads the file again, found by /NM or by position", async () => {
    const { doc, t, v } = await setup();
    doc.adoptFile(read([shx(0, "shx-named"), shx(1)]));
    t.setTool("rect");
    drag(t, v, [300, 100], [350, 150]);
    t.setTool("select");
    const ids = doc.markups.filter((m) => doc.cameWithFile.has(m.id)).map((m) => m.id);
    expect(ids).toEqual(["shx-named", "file-p0-a1"]);
    doc.hideAfterSave();
    doc.markSaved();
    doc.reread([{ page: 0, frame: F, annots: [shx(0, "shx-named"), shx(1)] }]);
    for (const id of ids) expect(doc.files.get(id)?.readOnly, id).toBe(true);
    doc.unlocked = true;
    expect(doc.editable(doc.byId("shx-named")!)).toBe(false);
  });

  it("covers your own Vellum markups too, and leaves the rest of a mixed selection free", async () => {
    const { doc, t } = await setup();
    doc.unlocked = true;
    const mine = { ...annot(rect("mine", "Matt James"), 0), flags: 64 };
    doc.adoptFile(read([mine, annot(rect("theirs", "Pat", 200), 1, false)]));
    expect(doc.files.get("mine")?.exact).toBe(true);
    expect(doc.editable(doc.byId("mine")!)).toBe(false);
    t.select(["mine", "theirs"]);
    expect(t.selectionReadOnly).toBe(false);
    t.restyle({ stroke: [0, 0, 1] });
    expect(doc.byId("theirs")!.style.stroke).toEqual([0, 0, 1]);
    expect(doc.byId("mine")!.style.stroke).not.toEqual([0, 0, 1]);
  });
});
