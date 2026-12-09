// Phase 7a's gestures against the stub viewer: the highlighter (Shift for a straight stroke),
// the callout (tip first, then the box), notes placed at a click, and text markups added from
// outside a gesture.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StubRenderer, doc as stubDoc, installFakes, openViewer, stubCanvas } from "./testkit";
import { Viewer } from "./viewer";
import { TextTool, selectionEnd, selectionLines, selectionRanges } from "./textTool";
import type { TextLayer } from "../text/layer";
import { type MarkQuad, type TextMarkVariant, textMarkStyle, textMarksFrom } from "../markup/kinds/textmark";
import { MarkupTool, type Mods } from "./markupTool";
import { MarkupDoc } from "./markupDoc";
import { type Markup, type MarkupOf, defaultStyle, DEFAULT_TEXT } from "../markup/types";

beforeEach(installFakes);
afterEach(() => {
  vi.useRealTimers();
});

const none: Mods = { shift: false, ctrl: false, alt: false };
const shift: Mods = { ...none, shift: true };

export async function setup() {
  const { v } = await openViewer([{ w: 600, h: 400 }]);
  v.setZoom(1);
  v.centreOn(0, 300, 200);
  const doc = new MarkupDoc();
  const t = new MarkupTool(v, {
    styleFor: (k) => defaultStyle(k),
    textStyle: () => DEFAULT_TEXT,
    author: () => "Tester",
    onChange: () => {},
  });
  t.attach(doc);
  return { v, doc, t };
}

const scr = (v: Viewer, x: number, y: number): [number, number] => v.pageToScreen(0, x, y)!;

function drag(t: MarkupTool, v: Viewer, pts: [number, number][], mods = none) {
  const s = pts.map((p) => scr(v, ...p));
  t.down(s[0][0], s[0][1], 1, mods);
  for (let i = 1; i < s.length; i++) for (let k = 1; k <= 4; k++) t.move(s[i - 1][0] + ((s[i][0] - s[i - 1][0]) * k) / 4, s[i - 1][1] + ((s[i][1] - s[i - 1][1]) * k) / 4, mods);
  const e = s[s.length - 1];
  t.up(e[0], e[1], mods);
}

function click(t: MarkupTool, v: Viewer, a: [number, number], clicks = 1, mods = none) {
  const [sx, sy] = scr(v, ...a);
  t.down(sx, sy, clicks, mods);
  t.up(sx, sy, mods);
}

const only = <K extends Markup["kind"]>(doc: MarkupDoc, kind: K) => doc.markups.find((m) => m.kind === kind) as MarkupOf<K>;

describe("highlighter", () => {
  it("draws freehand, and straight from the press with Shift", async () => {
    const { v, doc, t } = await setup();
    t.setTool("highlighter");
    drag(t, v, [[100, 100], [150, 140], [200, 100]]);
    const free = only(doc, "highlighter");
    expect(free.strokes[0].length).toBeGreaterThan(2);
    expect(free.style.width).toBe(12);

    drag(t, v, [[100, 200], [150, 240], [300, 200]], shift);
    const straight = doc.markups[1] as MarkupOf<"highlighter">;
    expect(straight.strokes[0]).toHaveLength(2);
    expect(straight.strokes[0][0][0]).toBeCloseTo(100, 0);
    expect(straight.strokes[0][1][0]).toBeCloseTo(300, 0);
    expect(straight.strokes[0][1][1]).toBeCloseTo(200, 0);
  });
});

describe("callout", () => {
  it("drags from the tip to where the box goes, then types", async () => {
    const { v, doc, t } = await setup();
    t.setTool("callout");
    drag(t, v, [[100, 100], [200, 150]]);
    const m = only(doc, "callout");
    expect(m.tip[0]).toBeCloseTo(100, 0);
    expect(m.elbow).toBeNull();
    // The box starts at the release point, on the far side from the tip.
    expect(m.rect[0]).toBeCloseTo(200, 0);
    expect((m.rect[1] + m.rect[3]) / 2).toBeCloseTo(150, 0);
    expect(t.editingMarkup()?.id).toBe(m.id);
    t.setText("Loose bolt");
    t.finishText();
    expect(only(doc, "callout").text).toBe("Loose bolt");
    expect(doc.history.canUndo).toBe(true);
  });

  it("clicks the tip, an elbow and the box; or the tip and a double-click for the box", async () => {
    const { v, doc, t } = await setup();
    t.setTool("callout");
    click(t, v, [100, 100]);
    click(t, v, [140, 60]);
    click(t, v, [180, 60]);
    const m = only(doc, "callout");
    expect(m.elbow![0]).toBeCloseTo(140, 0);
    expect(m.rect[0]).toBeCloseTo(180, 0);
    expect(t.editingMarkup()?.id).toBe(m.id);
    t.setText("A");
    t.finishText();

    click(t, v, [300, 300]);
    click(t, v, [250, 250]);
    click(t, v, [250, 250], 2);
    const second = doc.markups[1] as MarkupOf<"callout">;
    expect(second.elbow).toBeNull();
    // Left of the tip: the box sits to the left of the point.
    expect(second.rect[2]).toBeCloseTo(250, 0);
  });

  it("stays if nothing is typed, to be filled in later", async () => {
    const { v, doc, t } = await setup();
    t.setTool("callout");
    drag(t, v, [[100, 100], [200, 150]]);
    t.finishText();
    expect(doc.markups).toHaveLength(1);
  });

  it("keeps its tip when the box is dragged", async () => {
    const { v, doc, t } = await setup();
    t.setTool("callout");
    drag(t, v, [[100, 100], [200, 150]]);
    t.setText("Here");
    t.finishText();
    t.setTool("select");
    const m = only(doc, "callout");
    drag(t, v, [[m.rect[0] + 20, (m.rect[1] + m.rect[3]) / 2], [m.rect[0] + 60, (m.rect[1] + m.rect[3]) / 2 + 30]]);
    const moved = only(doc, "callout");
    expect(moved.tip).toEqual(m.tip);
    expect(moved.rect[0]).toBeCloseTo(m.rect[0] + 40, 0);
  });
});

describe("text markups from a selection", () => {
  /** One line of text per page at (100, 100), 6 x 10 pt per character. */
  function lineLayer(text: string): TextLayer {
    const n = text.length;
    const boxes = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) boxes.set([100 + 6 * i, 100, 106 + 6 * i, 110], i * 4);
    return { n, codes: Uint32Array.from([...text].map((c) => c.codePointAt(0)!)), boxes, flags: new Uint8Array(n).fill(2), links: [] };
  }
  class TextRenderer extends StubRenderer {
    constructor(private pages: string[]) {
      super(stubDoc(pages.map(() => ({ w: 600, h: 400 }))));
      this.auto = true;
    }
    async textLayer(_docId: number, page: number): Promise<TextLayer> {
      return lineLayer(this.pages[page]);
    }
  }
  async function withText(pages: string[]) {
    const r = new TextRenderer(pages);
    const v = new Viewer(stubCanvas(), {}, r);
    v.resize(800, 600, 1);
    await v.open("C:/x/doc.pdf", undefined, r);
    v.setZoom(1);
    v.centreOn(0, 150, 105);
    const tt = new TextTool(v, { openUrl: () => {} });
    const doc = new MarkupDoc();
    const t = new MarkupTool(v, { styleFor: (k) => defaultStyle(k), textStyle: () => DEFAULT_TEXT, author: () => "Tester", onChange: () => {} });
    t.attach(doc);
    return { v, tt, t, doc };
  }

  it("makes one markup per page from the selection's lines, with its text", async () => {
    const { tt, t, doc } = await withText(["Stage left rigging", "Truss and motors"]);
    tt.selection = { anchor: { page: 0, index: 6 }, focus: { page: 1, index: 5 } };
    const lines = await selectionLines(tt);
    expect(lines.map((l) => l.page)).toEqual([0, 1]);
    expect(lines[0].text).toBe("left rigging");
    expect(lines[0].quads[0][0]).toEqual([136, 100]);
    expect(lines[1].text).toBe("Truss");
    t.addMarkups(textMarksFrom(lines, "underline", textMarkStyle("underline"), "Tester"));
    expect(doc.markups.map((m) => [m.kind, m.page])).toEqual([["textmark", 0], ["textmark", 1]]);
    expect(t.selected()).toHaveLength(2);
    // One undo step for the lot.
    t.undo();
    expect(doc.markups).toHaveLength(0);
    // Where the bar goes: the end of the last line.
    tt.selection = { anchor: { page: 0, index: 0 }, focus: { page: 0, index: 5 } };
    expect((await selectionEnd(tt))?.quad[3]).toEqual([130, 110]);
  });

  it("selects a text markup on a press and leaves the press to text selection; it never moves", async () => {
    const { v, tt, t, doc } = await withText(["Stage left rigging"]);
    tt.selection = { anchor: { page: 0, index: 0 }, focus: { page: 0, index: 5 } };
    t.addMarkups(textMarksFrom(await selectionLines(tt), "highlight", textMarkStyle("highlight"), "Tester"));
    t.clearSelection();
    const m = doc.markups[0];
    const [sx, sy] = v.pageToScreen(0, 110, 105)!;
    expect(t.down(sx, sy, 1, none)).toBe(false);
    expect(t.selected().map((x) => x.id)).toEqual([m.id]);
    t.move(sx + 20, sy, none);
    t.up(sx + 20, sy, none);
    expect(doc.markups[0]).toBe(m);
    // Over it, the markup tool leaves the cursor to the text tool.
    t.move(sx, sy, none);
    expect(t.cursor()).toBeNull();
    // Nudging and Delete: it stays put, and goes.
    t.nudge(10, 0);
    expect((doc.markups[0] as MarkupOf<"textmark">).quads).toEqual((m as MarkupOf<"textmark">).quads);
    t.deleteSelection();
    expect(doc.markups).toHaveLength(0);
  });
});

describe("text markups never stack", () => {
  /** Lines of text, each at x 100, 12 pt apart from y 100; 6 x 10 pt per character, "\n" between. */
  function linesLayer(lines: string[]): TextLayer {
    const text = lines.join("\n");
    const n = text.length;
    const boxes = new Float32Array(n * 4);
    const flags = new Uint8Array(n);
    let line = 0, col = 0;
    for (let i = 0; i < n; i++) {
      if (text[i] === "\n") {
        line++;
        col = 0;
        continue;
      }
      boxes.set([100 + 6 * col, 100 + 12 * line, 106 + 6 * col, 110 + 12 * line], i * 4);
      flags[i] = 2;
      col++;
    }
    return { n, codes: Uint32Array.from([...text].map((c) => c.codePointAt(0)!)), boxes, flags, links: [] };
  }
  class LinesRenderer extends StubRenderer {
    constructor(private pages: string[][]) {
      super(stubDoc(pages.map(() => ({ w: 600, h: 400 }))));
      this.auto = true;
    }
    async textLayer(_docId: number, page: number): Promise<TextLayer> {
      return linesLayer(this.pages[page]);
    }
  }
  async function withLines(...pages: string[][]) {
    const r = new LinesRenderer(pages);
    const v = new Viewer(stubCanvas(), {}, r);
    v.resize(800, 600, 1);
    await v.open("C:/x/doc.pdf", undefined, r);
    v.setZoom(1);
    const tt = new TextTool(v, { openUrl: () => {} });
    const doc = new MarkupDoc();
    const t = new MarkupTool(v, { styleFor: (k) => defaultStyle(k), textStyle: () => DEFAULT_TEXT, author: () => "Tester", onChange: () => {} });
    t.attach(doc);
    /** Select [a, b) on a page (or on to `to`) and mark it, as the app does. */
    const mark = async (variant: TextMarkVariant, a: number, b: number, opts: { page?: number; to?: { page: number; index: number }; colour?: [number, number, number] } = {}) => {
      const page = opts.page ?? 0;
      tt.selection = { anchor: { page, index: a }, focus: opts.to ?? { page, index: b } };
      const style = { ...textMarkStyle(variant), ...(opts.colour ? { stroke: opts.colour } : {}) };
      t.markText(await selectionRanges(tt), variant, style, "Tester");
    };
    const marks = () => doc.markups as MarkupOf<"textmark">[];
    return { tt, t, doc, mark, marks };
  }

  it("grows a markup over more of the text: one markup, one undo step", async () => {
    const { t, mark, marks } = await withLines(["Stage left rigging"]);
    await mark("highlight", 0, 5);
    const first = marks()[0];
    expect(first.text).toBe("Stage");
    await mark("highlight", 3, 10);
    expect(marks()).toHaveLength(1);
    expect(marks()[0].id).toBe(first.id);
    expect(marks()[0].text).toBe("Stage left");
    expect(marks()[0].quads).toHaveLength(1);
    expect(marks()[0].quads[0][0]).toEqual([100, 100]);
    expect(marks()[0].quads[0][1]).toEqual([160, 100]);
    expect(t.selected().map((m) => m.id)).toEqual([first.id]);
    t.undo();
    expect(marks()).toHaveLength(1);
    expect(marks()[0].text).toBe("Stage");
  });

  it("merges every markup the selection touches into one, over lines, in reading order", async () => {
    const { t, mark, marks } = await withLines(["Stage left", "Truss and motors"]);
    await mark("underline", 0, 5); // "Stage"
    await mark("underline", 17, 20); // "and"
    expect(marks()).toHaveLength(2);
    await mark("underline", 3, 18); // "ge left", the break, "Truss a"
    expect(marks()).toHaveLength(1);
    expect(marks()[0].text).toBe("Stage left\nTruss and");
    expect(marks()[0].quads).toHaveLength(2);
    t.undo();
    expect(marks().map((m) => m.text)).toEqual(["Stage", "and"]);
  });

  it("takes a markup off when exactly its text is marked again in its colour", async () => {
    const { t, mark, marks } = await withLines(["Stage left rigging"]);
    await mark("strike", 6, 10);
    // The same characters with the space after: spaces don't count.
    await mark("strike", 6, 11);
    expect(marks()).toHaveLength(0);
    expect(t.selected()).toHaveLength(0);
    t.undo();
    expect(marks().map((m) => m.text)).toEqual(["left"]);
  });

  it("takes a selection inside a markup off it in its colour, splitting what's left", async () => {
    const { t, mark, marks } = await withLines(["Stage left rigging"]);
    const theirs = textMarksFrom([{ page: 0, quads: [[[100, 100], [208, 100], [100, 110], [208, 110]]], text: "" }], "highlight", textMarkStyle("highlight"), "Other")[0];
    t.addMarkups([theirs]);
    await mark("underline", 0, 5); // another variant, after it in the list: untouched
    const under = marks()[1];
    await mark("highlight", 6, 10); // "left"
    expect(marks().map((m) => [m.variant, m.text])).toEqual([["highlight", "Stage"], ["highlight", "rigging"], ["underline", "Stage"]]);
    const [first, rest] = marks();
    // The first piece is the markup itself, in its place; the rest a new one like it.
    expect(first.id).toBe(theirs.id);
    expect(rest.id).not.toBe(theirs.id);
    expect(rest.meta.author).toBe("Other");
    expect(rest.style).toEqual(theirs.style);
    expect(first.quads).toEqual([[[100, 100], [130, 100], [100, 110], [130, 110]]]);
    expect(rest.quads).toEqual([[[166, 100], [208, 100], [166, 110], [208, 110]]]);
    expect(marks()[2]).toBe(under);
    expect(t.selected()).toHaveLength(0);
    // One undo step puts it back whole.
    t.undo();
    expect(marks().map((m) => m.text)).toEqual(["", "Stage"]);
    expect(marks()[0]).toBe(theirs);
  });

  it("takes an end off a markup, keeping one piece; across lines too", async () => {
    const { mark, marks } = await withLines(["Stage left", "Truss and motors"]);
    await mark("strike", 0, 27);
    const id = marks()[0].id;
    await mark("strike", 0, 6); // "Stage" and the space after
    expect(marks().map((m) => [m.id, m.text])).toEqual([[id, "left\nTruss and motors"]]);
    await mark("strike", 6, 17); // "left", the break, "Truss "
    expect(marks().map((m) => m.text)).toEqual(["and motors"]);
    expect(marks()[0].id).toBe(id);
    expect(marks()[0].quads).toHaveLength(1);
  });

  it("gives only the selection inside a markup a new colour, never stacked", async () => {
    const { t, mark, marks } = await withLines(["Stage left rigging"]);
    await mark("highlight", 0, 18);
    const was = marks()[0];
    await mark("highlight", 6, 10, { colour: [0, 1, 0] });
    expect(marks().map((m) => [m.text, m.style.stroke])).toEqual([
      ["Stage", was.style.stroke],
      ["rigging", was.style.stroke],
      ["left", [0, 1, 0]],
    ]);
    expect(marks()[0].id).toBe(was.id);
    const piece = marks()[2];
    expect(piece.quads).toEqual([[[136, 100], [160, 100], [136, 110], [160, 110]]]);
    expect(piece.style.opacity).toBe(textMarkStyle("highlight").opacity);
    expect(t.selected().map((m) => m.id)).toEqual([piece.id]);
    t.undo();
    expect(marks()).toEqual([was]);
    // The exact text in another colour: recoloured, not taken off.
    await mark("highlight", 0, 18, { colour: [1, 0, 0] });
    expect(marks()).toHaveLength(1);
    expect(marks()[0].id).toBe(was.id);
    expect(marks()[0].style.stroke).toEqual([1, 0, 0]);
  });

  it("takes off one read back from a saved file, its colour rounded there", async () => {
    const { mark, marks } = await withLines(["Stage left rigging"]);
    const picked: [number, number, number] = [123 / 255, 45 / 255, 200 / 255];
    // As saved and read back: three decimals (markup/pdf.ts).
    const saved = picked.map((c) => Math.round(c * 1000) / 1000) as [number, number, number];
    await mark("highlight", 0, 5, { colour: saved });
    await mark("highlight", 0, 5, { colour: picked });
    expect(marks()).toHaveLength(0);
  });

  it("merges in the new colour", async () => {
    const { mark, marks } = await withLines(["Stage left rigging"]);
    await mark("highlight", 0, 5);
    await mark("highlight", 0, 10, { colour: [0, 1, 0] });
    expect(marks()).toHaveLength(1);
    expect(marks()[0].style.stroke).toEqual([0, 1, 0]);
    expect(marks()[0].style.opacity).toBe(textMarkStyle("highlight").opacity);
  });

  it("keeps each variant to itself: an underline under a highlight is a second markup", async () => {
    const { mark, marks } = await withLines(["Stage left rigging"]);
    await mark("highlight", 0, 10);
    await mark("underline", 0, 10);
    expect(marks().map((m) => m.variant)).toEqual(["highlight", "underline"]);
  });

  it("leaves a markup the file's lock keeps, and makes a new one beside it", async () => {
    const { doc, mark, marks } = await withLines(["Stage left rigging"]);
    await mark("highlight", 0, 5);
    const kept = marks()[0];
    vi.spyOn(doc, "editable").mockImplementation((m) => m.id !== kept.id);
    await mark("highlight", 0, 5);
    expect(marks()).toHaveLength(2);
    expect(marks()[0]).toBe(kept);
  });

  it("works page by page, as one undo step", async () => {
    const { t, mark, marks } = await withLines(["Stage left rigging"], ["Truss and motors"]);
    await mark("highlight", 0, 5);
    await mark("highlight", 3, 0, { to: { page: 1, index: 5 } });
    expect(marks().map((m) => [m.page, m.text])).toEqual([[0, "Stage left rigging"], [1, "Truss"]]);
    t.undo();
    expect(marks().map((m) => [m.page, m.text])).toEqual([[0, "Stage"]]);
  });

  it("merges with a markup another app wrote, its quads in round order", async () => {
    const { t, mark, marks } = await withLines(["Stage left rigging"]);
    const round: MarkQuad = [[100, 100], [130, 100], [130, 110], [100, 110]];
    const theirs = textMarksFrom([{ page: 0, quads: [round], text: "" }], "highlight", textMarkStyle("highlight"), "Other")[0];
    t.addMarkups([theirs]);
    await mark("highlight", 0, 10);
    expect(marks()).toHaveLength(1);
    expect(marks()[0].id).toBe(theirs.id);
    expect(marks()[0].text).toBe("Stage left");
  });
});

describe("note", () => {
  it("places a note centred on a click, selected, and keeps it when empty", async () => {
    const { v, doc, t } = await setup();
    t.setTool("note");
    click(t, v, [200, 150]);
    const m = only(doc, "note");
    expect(m.at[0]).toBeCloseTo(190, 0);
    expect(m.at[1]).toBeCloseTo(140, 0);
    expect(m.text).toBe("");
    expect(t.selected().map((x) => x.id)).toEqual([m.id]);
    // Its wording, set by the note editor, is one undo step.
    t.updateMarkup({ ...m, text: "Check" });
    expect(only(doc, "note").text).toBe("Check");
    t.undo();
    expect(only(doc, "note").text).toBe("");
  });

  // Stage 7: pinned open or not, as the note editor and the pinned box set it.
  it("starts unpinned; pinning and unpinning are each one undo step on that note", async () => {
    const { v, doc, t } = await setup();
    t.setTool("note");
    click(t, v, [200, 150]);
    click(t, v, [300, 250]);
    const [a, b] = doc.markups.filter((x): x is MarkupOf<"note"> => x.kind === "note");
    expect(a.pinned).toBeFalsy();
    t.updateMarkup({ ...a, pinned: true });
    expect((doc.byId(a.id) as MarkupOf<"note">).pinned).toBe(true);
    expect((doc.byId(b.id) as MarkupOf<"note">).pinned).toBeFalsy();
    t.updateMarkup({ ...(doc.byId(a.id) as MarkupOf<"note">), pinned: false });
    expect((doc.byId(a.id) as MarkupOf<"note">).pinned).toBe(false);
    t.undo();
    expect((doc.byId(a.id) as MarkupOf<"note">).pinned).toBe(true);
    t.undo();
    expect((doc.byId(a.id) as MarkupOf<"note">).pinned).toBeFalsy();
    expect(doc.markups.filter((x) => x.kind === "note")).toHaveLength(2);
  });

  it("is dragged by its icon in Select", async () => {
    const { v, doc, t } = await setup();
    t.setTool("note");
    click(t, v, [200, 150]);
    t.setTool("select");
    drag(t, v, [[200, 150], [260, 170]]);
    expect(only(doc, "note").at[0]).toBeCloseTo(250, 0);
  });
});
