// From page coordinates to the PDF: the page frame (rotation and page box, from the backend's
// doc_page_frame, mirroring text::PageFrame in src-tauri/src/text.rs), and drawing operations
// as an appearance stream's operators in PDF user space. Pure.

import type { Pt, Rect } from "./types";
import type { Op } from "./ops";
import { SYMBOL_FONT, baseFont, fontResource, pdfBytes, runs } from "./fonts";
// Stamps
import { imageResName } from "./stamps";
import { turnPt, turnedCorners } from "./turn"; // Stage 8

/** A page's /Rotate (quarter turns clockwise) and visible box in user space [l, b, r, t]. */
export interface Frame {
  quarterTurns: number;
  bbox: [number, number, number, number];
}

/** A page point (y down, rotation applied) in PDF user space: the inverse of PageFrame::to_page. */
export function toUser(f: Frame, x: number, y: number): Pt {
  const [l, b, r, t] = f.bbox;
  switch (((f.quarterTurns % 4) + 4) % 4) {
    case 1:
      return [y + l, x + b];
    case 2:
      return [r - x, y + b];
    case 3:
      return [r - y, t - x];
    default:
      return [x + l, t - y];
  }
}

/** A user-space point back on the page (PageFrame::to_page). */
export function toPage(f: Frame, x: number, y: number): Pt {
  const [l, b, r, t] = f.bbox;
  switch (((f.quarterTurns % 4) + 4) % 4) {
    case 1:
      return [y - b, x - l];
    case 2:
      return [r - x, y - b];
    case 3:
      return [t - y, r - x];
    default:
      return [x - l, t - y];
  }
}

/** A page rectangle in user space. */
export function rectToUser(f: Frame, r: Rect): Rect {
  const a = toUser(f, r[0], r[1]);
  const b = toUser(f, r[2], r[3]);
  return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])];
}

/** A direction (not a point) in user space. */
function dirToUser(f: Frame, d: Pt): Pt {
  const o = toUser(f, 0, 0);
  const p = toUser(f, d[0], d[1]);
  return [p[0] - o[0], p[1] - o[1]];
}

/** Compact number: at most 3 decimals, no trailing zeros. */
export function n(v: number): string {
  const s = v.toFixed(3).replace(/\.?0+$/, "");
  return s === "-0" ? "0" : s;
}

const rgb = (c: [number, number, number]) => `${n(c[0])} ${n(c[1])} ${n(c[2])}`;

export interface Content {
  ops: string;
  /** Line (/CA) and fill (/ca) opacity for /GS0, if any operation uses it. */
  opacity: number | null;
  fillOpacity: number | null;
  /**
   * Every graphics state the operators name, [/CA, /ca] for /GS0, /GS1 and so on: one per
   * distinct opacity, so a callout's filled end keeps the line's opacity while its box keeps the
   * background's (docs/review-full.md, 21). Empty when none is named.
   */
  states: [number, number][];
  /** The fonts used: resource name to /BaseFont. */
  fonts: Record<string, string>;
}

/** Drawing operations as appearance-stream operators in user space. */
export function toContent(f: Frame, ops: Op[]): Content {
  const out: string[] = [];
  // The graphics states named so far. An operation sets only the opacities it uses (/CA if it
  // strokes, /ca if it fills), so it shares a state with any other that agrees on those; what no
  // operation sets is 1. docs/review-full.md, 21.
  const states: { CA?: number; ca?: number }[] = [];
  const gs = (CA: number | undefined, ca: number | undefined) => {
    const fits = (g: { CA?: number; ca?: number }) => (CA === undefined || g.CA === undefined || g.CA === CA) && (ca === undefined || g.ca === undefined || g.ca === ca);
    let i = states.findIndex(fits);
    if (i < 0) i = states.push({}) - 1;
    if (CA !== undefined) states[i].CA = CA;
    if (ca !== undefined) states[i].ca = ca;
    out.push(`/GS${i} gs`);
  };
  const fonts: Record<string, string> = {};
  const pt = (x: number, y: number) => {
    const u = toUser(f, x, y);
    return `${n(u[0])} ${n(u[1])}`;
  };
  for (const op of ops) {
    out.push("q");
    // Stamps
    if (op.t === "image") {
      // The image's unit square onto its box: (0, 0) is the picture's bottom left, which sits
      // at the box's bottom left on the page (y down); worked out through toUser so a rotated
      // page keeps the picture upright as rendered.
      // Stage 8: a turned picture's corners turn about its centre first; see-through via a graphics state.
      // Cropped: the whole picture's box (bigger, around this one) turns about this box's centre,
      // and the drawing is clipped to this box.
      const box = turnedCorners(op.rect, op.angle ?? 0);
      const k = op.crop;
      let whole = box;
      if (k) {
        const [x0, y0, x1, y1] = op.rect;
        const W = (x1 - x0) / (k[2] - k[0]), H = (y1 - y0) / (k[3] - k[1]);
        const left = x0 - k[0] * W, top = y0 - k[1] * H;
        const c: Pt = [(x0 + x1) / 2, (y0 + y1) / 2];
        whole = ([[left, top], [left + W, top], [left + W, top + H], [left, top + H]] as Pt[]).map((q) => turnPt(q, c, op.angle ?? 0));
        out.push(`${pt(box[0][0], box[0][1])} m ${pt(box[1][0], box[1][1])} l ${pt(box[2][0], box[2][1])} l ${pt(box[3][0], box[3][1])} l h W n`);
      }
      const [tl, , br, bl] = whole;
      const o = toUser(f, bl[0], bl[1]), u = toUser(f, br[0], br[1]), v = toUser(f, tl[0], tl[1]);
      if (op.opacity !== undefined && op.opacity < 1) gs(undefined, op.opacity);
      out.push(`${n(u[0] - o[0])} ${n(u[1] - o[1])} ${n(v[0] - o[0])} ${n(v[1] - o[1])} ${n(o[0])} ${n(o[1])} cm`, `/${imageResName(op.hash)} Do`, "Q");
      continue;
    }

    if (op.t === "path") {
      // Text markups: a blended path names a graphics state (which carries /BM, AnnotSpec.blend)
      // even when it isn't see-through.
      const so = !!op.stroke && op.strokeOpacity < 1, fo = !!op.fill && op.fillOpacity < 1;
      if (so || fo || op.blend) gs(op.stroke ? op.strokeOpacity : undefined, op.fill ? op.fillOpacity : undefined);
      if (op.stroke) out.push(`${rgb(op.stroke)} RG`);
      if (op.fill) out.push(`${rgb(op.fill)} rg`);
      out.push(`${n(op.width)} w`, op.decoration ? "1 j 0 J" : "1 j 1 J");
      if (op.dash?.length) out.push(`[${op.dash.map(n).join(" ")}] 0 d`);
      for (const s of op.segs) {
        if (s[0] === "M") out.push(`${pt(s[1], s[2])} m`);
        else if (s[0] === "L") out.push(`${pt(s[1], s[2])} l`);
        else if (s[0] === "C") out.push(`${pt(s[1], s[2])} ${pt(s[3], s[4])} ${pt(s[5], s[6])} c`);
        else out.push("h");
      }
      out.push(op.fill && op.stroke ? "B" : op.fill ? "f" : op.stroke ? "S" : "n");
    } else {
      // Stage 8: see-through text (a stamp's opacity) fills through a graphics state.
      if (op.opacity !== undefined && op.opacity < 1) gs(undefined, op.opacity);
      const res = fontResource(op.face);
      fonts[res] = baseFont(op.face);
      if (op.clip) {
        out.push(`${pt(op.clip[0][0], op.clip[0][1])} m`);
        for (const p of op.clip.slice(1)) out.push(`${pt(p[0], p[1])} l`);
        out.push("h W n");
      }
      // Reading direction and "up" on the page (y down: up is the direction rotated back a
      // quarter turn), carried into user space, so the text stays upright on screen.
      const d = dirToUser(f, op.dir);
      const up = dirToUser(f, [op.dir[1], -op.dir[0]]);
      out.push("BT", `${rgb(op.colour)} rg`, `/${res} ${n(op.size)} Tf`);
      let font = res;
      op.lines.forEach((line, i) => {
        // Line i starts i leadings "down" from the first, down being (-dir.y, dir.x) on the page.
        // Moved along the line by its alignment offset.
        const o = op.offsets[i] ?? 0;
        const u = toUser(f, op.origin[0] - op.dir[1] * i * op.leading + op.dir[0] * o, op.origin[1] + op.dir[0] * i * op.leading + op.dir[1] * o);
        out.push(`${n(d[0])} ${n(d[1])} ${n(up[0])} ${n(up[1])} ${n(u[0])} ${n(u[1])} Tm`);
        // Run by run, switching to the standard Symbol font for what WinAnsi lacks and it has
        // (fonts.ts runs; docs/0.2.2-scope.md, B): each Tj moves on by its own widths.
        for (const r of runs(line, op.size, op.face)) {
          const want = r.symbol ? SYMBOL_FONT.resource : res;
          if (want !== font) {
            out.push(`/${want} ${n(op.size)} Tf`);
            font = want;
          }
          if (r.symbol) fonts[SYMBOL_FONT.resource] = SYMBOL_FONT.base;
          out.push(`(${pdfBytes(r.bytes)}) Tj`);
        }
        if (!line) out.push("() Tj");
      });
      out.push("ET");
    }
    out.push("Q");
  }
  // Each state sets both, 1 for whichever no operation through it uses.
  const done = states.map((g): [number, number] => [g.CA ?? 1, g.ca ?? 1]);
  return { ops: out.join("\n"), opacity: done[0]?.[0] ?? null, fillOpacity: done[0]?.[1] ?? null, states: done, fonts };
}
