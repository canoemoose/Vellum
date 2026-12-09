// A highlighted link (9 December 2026): the click that selects a text markup over a link
// doesn't follow the link; a click on the markup once selected does, and a link with no markup
// on it is followed as ever. Through the app's own routing of a left press (leftPress.ts).

import { beforeEach, describe, expect, it, vi } from "vitest";
import { StubRenderer, doc as stubDoc, installFakes, stubCanvas } from "./testkit";
import { Viewer } from "./viewer";
import { TextTool, selectionRanges } from "./textTool";
import type { TextLayer } from "../text/layer";
import { textMarkStyle } from "../markup/kinds/textmark";
import { MarkupTool, type Mods } from "./markupTool";
import { MarkupDoc } from "./markupDoc";
import { defaultStyle, DEFAULT_TEXT } from "../markup/types";
import { leftPressDown } from "./leftPress";

beforeEach(installFakes);

const none: Mods = { shift: false, ctrl: false, alt: false };
const shift: Mods = { ...none, shift: true };
const URL_A = "https://example.com/a";
const URL_B = "https://example.com/b";

/** "Stage left rigging" at (100, 100), 6 x 10 pt a character; "Stage" and "rigging" are links. */
function layer(): TextLayer {
  const text = "Stage left rigging";
  const n = text.length;
  const boxes = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) boxes.set([100 + 6 * i, 100, 106 + 6 * i, 110], i * 4);
  return {
    n,
    codes: Uint32Array.from([...text].map((c) => c.codePointAt(0)!)),
    boxes,
    flags: new Uint8Array(n).fill(2),
    links: [
      { rects: [[100, 100, 130, 110]], uri: URL_A, page: null, y: null },
      { rects: [[166, 100, 208, 110]], uri: URL_B, page: null, y: null },
    ],
  };
}

class LinkRenderer extends StubRenderer {
  constructor() {
    super(stubDoc([{ w: 600, h: 400 }]));
    this.auto = true;
  }
  async textLayer(): Promise<TextLayer> {
    return layer();
  }
}

async function setup() {
  const r = new LinkRenderer();
  const v = new Viewer(stubCanvas(), {}, r);
  v.resize(800, 600, 1);
  await v.open("C:/x/doc.pdf", undefined, r);
  v.setZoom(1);
  v.centreOn(0, 150, 105);
  const openUrl = vi.fn();
  const tt = new TextTool(v, { openUrl });
  const doc = new MarkupDoc();
  const t = new MarkupTool(v, { styleFor: (k) => defaultStyle(k), textStyle: () => DEFAULT_TEXT, author: () => "Tester", onChange: () => {} });
  t.attach(doc);
  // "Stage" highlighted; "rigging" left plain.
  tt.selection = { anchor: { page: 0, index: 0 }, focus: { page: 0, index: 5 } };
  t.markText(await selectionRanges(tt), "highlight", textMarkStyle("highlight"), "Tester");
  tt.clear();
  t.clearSelection();
  const on = { markups: true, text: true };
  const click = (x: number, y: number, mods = none) => {
    const [sx, sy] = v.pageToScreen(0, x, y)!;
    leftPressDown(t, tt, on, sx, sy, 1, mods);
    if (t.active) t.up(sx, sy, mods);
    else tt.pointerUp();
  };
  /** A fresh text tool, its page's layer not yet fetched. */
  const coldText = () => new TextTool(v, { openUrl });
  return { v, t, tt, doc, openUrl, click, on, coldText };
}

describe("a click on a highlighted link", () => {
  it("selects the markup without following; a second click follows", async () => {
    const { t, doc, openUrl, click } = await setup();
    click(110, 105);
    expect(t.selected().map((m) => m.id)).toEqual([doc.markups[0].id]);
    expect(openUrl).not.toHaveBeenCalled();
    click(110, 105);
    expect(openUrl).toHaveBeenCalledWith(URL_A);
    expect(t.selected()).toHaveLength(1);
  });

  it("follows a link with no markup on it", async () => {
    const { openUrl, click } = await setup();
    click(180, 105);
    expect(openUrl).toHaveBeenCalledWith(URL_B);
  });

  it("doesn't follow when Shift adds the markup to the selection or takes it out", async () => {
    const { t, openUrl, click } = await setup();
    click(110, 105, shift);
    expect(t.selected()).toHaveLength(1);
    click(110, 105, shift);
    expect(t.selected()).toHaveLength(0);
    expect(openUrl).not.toHaveBeenCalled();
  });

  it("holds when the page's text arrives after the press", async () => {
    const { v, t, openUrl, on, coldText } = await setup();
    const [sx, sy] = v.pageToScreen(0, 110, 105)!;
    const press = async (tt: TextTool) => {
      leftPressDown(t, tt, on, sx, sy, 1, none);
      await vi.advanceTimersByTimeAsync(50); // the layer arrives
      tt.pointerUp();
    };
    await press(coldText());
    expect(t.selected()).toHaveLength(1);
    expect(openUrl).not.toHaveBeenCalled();
    await press(coldText());
    expect(openUrl).toHaveBeenCalledWith(URL_A);
  });
});
