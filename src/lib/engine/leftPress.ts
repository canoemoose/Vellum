// Who takes a left press on the page in the app: markups first (handles, markups, drawing
// tools), then text and links, then a marquee. Svelte-free; App feeds it input.ts's presses.
//
// A text markup hands its press on to text selection (so highlighted text can still be
// selected and copied). Over a link, the click that selects the markup doesn't follow the link
// as well, or a highlighted link could never be selected by clicking: the next click, on the
// markup now selected, follows it.

import type { MarkupTool, Mods } from "./markupTool";
import type { TextTool } from "./textTool";

export interface LeftPressOn {
  /** A PDF is open (markups can be drawn and picked). */
  markups: boolean;
  /** Its text can be selected. */
  text: boolean;
}

/** Route a left press; true if something took it. */
export function leftPressDown(mt: MarkupTool, tt: TextTool, on: LeftPressOn, x: number, y: number, clicks: number, mods: Mods): boolean {
  if (on.markups && mt.down(x, y, clicks, mods)) return true;
  if (on.text && mt.tool === "select" && tt.pointerDown(x, y, clicks, !(on.markups && mt.pressPickedTextMark))) return true;
  return on.markups && mt.marqueeDown(x, y, mods);
}
