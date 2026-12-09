// Text markups never stack (9 December 2026): marking text that a markup of the same variant
// already covers on that page grows that markup instead of laying a second over it. What a
// markup covers is worked out in characters, from the page's text layer: every character with
// a box (not a space or a line break) whose box's middle lies in one of the markup's quads. That
// works the same for Vellum's own markups, for ones read back from a saved file and for other
// apps' (which only ever carry quads), whatever the text's direction.
//
// Per page, against the markups of the same variant there that may be changed:
// - nothing of the selection marked: a new markup, as before;
// - the selection is exactly one markup's characters, same colour: that markup goes (a toggle);
//   in another colour, that markup takes the new colour;
// - the selection is inside one markup, fewer than all its characters (9 December 2026, Matt):
//   the selected characters come off it. What's left is split into runs in reading order: the
//   first keeps the markup's id, place in the list, author and style; each further run is a new
//   markup like it, placed after it. In another colour the selected characters then become one
//   markup of their own in the new colour, after those. Never stacked;
// - otherwise: the markups it touches become one, over every character of theirs and the
//   selection's, in the new colour. It keeps the first one's id, place in the list and author.
// Pure.

import type { Markup, Pt, Style } from "./types";
import { type TextLayer, boxOf, hasBox, textOf } from "../text/layer";
import { lineQuads } from "../text/quads";
import { insidePolygon } from "./shape";
import { newId } from "./base";
import { type MarkQuad, type TextMarkMarkup, type TextMarkVariant, textMarksFrom } from "./kinds/textmark";

/** One page's part of a text selection: its layer and the character range [a, b). */
export interface PageRange {
  page: number;
  layer: TextLayer;
  a: number;
  b: number;
}

export interface TextMarkPlan {
  /** The page's markups after marking (the whole list). */
  next: Markup[];
  /** What to select afterwards: the markups made or changed. */
  select: string[];
  /** Whether anything changed (no change, no undo step). */
  changed: boolean;
}

/** A character that counts towards what's marked: it has a box and isn't white space. */
function counts(l: TextLayer, i: number): boolean {
  return hasBox(l, i) && !/\s/u.test(String.fromCodePoint(l.codes[i]));
}

function inQuad(p: Pt, q: MarkQuad): boolean {
  // Corners are top left, top right, bottom left, bottom right; another app's may come in
  // round order instead, so either reading.
  return insidePolygon(p, [q[0], q[1], q[3], q[2]]) || insidePolygon(p, [q[0], q[1], q[2], q[3]]);
}

/** The characters of the page a markup covers (see the top of the file). */
export function coveredChars(l: TextLayer, quads: MarkQuad[]): Set<number> {
  const out = new Set<number>();
  if (!quads.length) return out;
  const pts = quads.flat();
  const x0 = Math.min(...pts.map((p) => p[0])), x1 = Math.max(...pts.map((p) => p[0]));
  const y0 = Math.min(...pts.map((p) => p[1])), y1 = Math.max(...pts.map((p) => p[1]));
  for (let i = 0; i < l.n; i++) {
    if (!counts(l, i)) continue;
    const b = boxOf(l, i);
    const c: Pt = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
    if (c[0] < x0 || c[0] > x1 || c[1] < y0 || c[1] > y1) continue;
    if (quads.some((q) => inQuad(c, q))) out.add(i);
  }
  return out;
}

/** The characters of [a, b) that count. */
function charsIn(l: TextLayer, a: number, b: number): Set<number> {
  const out = new Set<number>();
  for (let i = Math.max(0, a); i < Math.min(l.n, b); i++) if (counts(l, i)) out.add(i);
  return out;
}

const sameSet = (a: Set<number>, b: Set<number>) => a.size === b.size && [...a].every((i) => b.has(i));
/** Within half a step of 255: a saved file keeps colours to three decimals (markup/pdf.ts). */
const COLOUR_TOL = 0.5 / 255;
const sameColour = (a: Style, b: Style) => Math.abs(a.opacity - b.opacity) < COLOUR_TOL && a.stroke.every((v, i) => Math.abs(v - b.stroke[i]) < COLOUR_TOL);

/**
 * Runs of characters to mark for a set of them, in reading order: neighbours join across
 * anything between them that doesn't count (spaces, line breaks), so a markup over two words
 * covers the space between, as a selection would. A character that counts but isn't in the set
 * (one taken off a markup, say) is never joined across: the run breaks there.
 */
function runsOf(l: TextLayer, chars: Set<number>): [number, number][] {
  const idx = [...chars].sort((x, y) => x - y);
  const out: [number, number][] = [];
  for (const i of idx) {
    const last = out[out.length - 1];
    if (last) {
      let gap = true;
      for (let k = last[1]; k < i; k++) if (counts(l, k)) gap = false;
      if (gap) {
        last[1] = i + 1;
        continue;
      }
    }
    out.push([i, i + 1]);
  }
  return out;
}

/**
 * Mark the selection's pages with one variant, merging with what's already marked (see the top
 * of the file). `editable` says which markups may be changed (the file's lock keeps the rest:
 * beside one of those a new markup is made, as before).
 */
export function planTextMarks(
  markups: Markup[],
  pages: PageRange[],
  variant: TextMarkVariant,
  style: Style,
  author: string,
  editable: (m: Markup) => boolean,
  now = new Date().toISOString(),
): TextMarkPlan {
  let next = markups;
  const select: string[] = [];
  let changed = false;
  for (const { page, layer: l, a, b } of pages) {
    const sel = charsIn(l, a, b);
    const touching = sel.size
      ? next
          .filter((m): m is TextMarkMarkup => m.kind === "textmark" && m.page === page && m.variant === variant && editable(m))
          .map((m) => ({ m, chars: coveredChars(l, m.quads) }))
          .filter(({ chars }) => [...chars].some((i) => sel.has(i)))
      : [];
    if (!touching.length) {
      const made = textMarksFrom([{ page, quads: lineQuads(l, a, b), text: textOf(l, a, b).trim() }], variant, style, author, now);
      if (!made.length) continue;
      next = [...next, ...made];
      select.push(made[0].id);
      changed = true;
      continue;
    }
    const all = new Set(sel);
    for (const t of touching) for (const i of t.chars) all.add(i);
    const keep = touching[0];
    if (touching.length === 1 && all.size === keep.chars.size) {
      // Nothing more to mark: the selection is all inside one markup.
      const same = sameColour(keep.m.style, style);
      const newStyle: Style = { ...keep.m.style, stroke: [...style.stroke], opacity: style.opacity };
      if (sameSet(sel, keep.chars)) {
        if (same) next = next.filter((m) => m.id !== keep.m.id);
        else {
          const recoloured: TextMarkMarkup = { ...keep.m, style: newStyle, meta: { ...keep.m.meta, modified: now } };
          next = next.map((m) => (m.id === keep.m.id ? recoloured : m));
          select.push(keep.m.id);
        }
        changed = true;
        continue;
      }
      // Part of it: those characters come off, and what's left stays in pieces.
      const rest = new Set([...keep.chars].filter((i) => !sel.has(i)));
      const pieces = runsOf(l, rest).map(([x, y], k): TextMarkMarkup => ({
        ...keep.m,
        ...(k ? { id: newId(), meta: { ...keep.m.meta, created: now, modified: now } } : { meta: { ...keep.m.meta, modified: now } }),
        quads: lineQuads(l, x, y),
        text: textOf(l, x, y).trim(),
        style: { ...keep.m.style },
      }));
      if (!same) {
        // The selected characters in the new colour, as one markup of their own.
        const runs = runsOf(l, sel);
        const [made] = textMarksFrom(
          [{ page, quads: runs.flatMap(([x, y]) => lineQuads(l, x, y)), text: runs.map(([x, y]) => textOf(l, x, y).trim()).join(" ") }],
          variant,
          newStyle,
          author,
          now,
        );
        if (made) {
          pieces.push(made);
          select.push(made.id);
        }
      }
      next = next.flatMap((m) => (m.id === keep.m.id ? pieces : [m]));
      changed = true;
      continue;
    }
    const runs = runsOf(l, all);
    const merged: TextMarkMarkup = {
      ...keep.m,
      quads: runs.flatMap(([x, y]) => lineQuads(l, x, y)),
      text: runs.map(([x, y]) => textOf(l, x, y).trim()).join(" "),
      style: { ...keep.m.style, stroke: [...style.stroke], opacity: style.opacity },
      meta: { ...keep.m.meta, modified: now },
    };
    const gone = new Set(touching.slice(1).map((t) => t.m.id));
    next = next.filter((m) => !gone.has(m.id)).map((m) => (m.id === keep.m.id ? merged : m));
    select.push(merged.id);
    changed = true;
  }
  return { next, select, changed };
}
