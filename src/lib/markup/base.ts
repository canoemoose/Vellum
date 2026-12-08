// The markup model's common ground: plain objects in Vellum page coordinates (points, y down,
// the page as rendered with its /Rotate applied), the style every kind shares, and the empty
// list of kinds that each file under kinds/ adds itself to. A leaf: the kinds import from here,
// never from types.ts (which reaches the kinds' registry). Pure; see docs/editing-phase2-scope.md.

import type { Face, Family } from "./fonts";

export type Pt = [number, number];
export type Rgb = [number, number, number];
/** [x0, y0, x1, y1], x0 <= x1 and y0 <= y1. */
export type Rect = [number, number, number, number];

export interface Style {
  /** Line colour, 0..1 per channel. */
  stroke: Rgb;
  /** Line weight in points on paper. */
  width: number;
  /** Fill, or none. */
  fill: Rgb | null;
  /** Line opacity, 0..1. */
  opacity: number;
  /** Fill opacity, 0..1. Older recovery files lack it: read it with fillOpacity(). */
  fillOpacity: number;
  /** Dash pattern in points, or solid. */
  dash: number[] | null;
  /** Arrows only: how the tail and the head end. Read it with arrowEnds(). */
  ends?: [LineEnd, LineEnd];
}

/** How an arrow's end is drawn; each is a standard PDF line ending (lineEndName). */
export type LineEnd = "none" | "open" | "filled" | "dot" | "bar" | "slash";
export const LINE_ENDS: LineEnd[] = ["none", "open", "filled", "dot", "bar", "slash"];
export const DEFAULT_ENDS: [LineEnd, LineEnd] = ["none", "open"];

/** An arrow's [tail, head] ends (arrows drawn before ends could be chosen had an open head). */
export function arrowEnds(s: Style): [LineEnd, LineEnd] {
  const ok = (e: unknown): e is LineEnd => LINE_ENDS.includes(e as LineEnd);
  return Array.isArray(s.ends) && s.ends.length === 2 && ok(s.ends[0]) && ok(s.ends[1]) ? [s.ends[0], s.ends[1]] : [...DEFAULT_ENDS];
}

/**
 * A change of style from the properties bar: any of a style's settings, or just one end of an
 * arrow (0 the tail, 1 the head), so a change of head leaves each arrow's own tail as it is
 * (docs/review-full.md, 64). `end` is never stored: applyStyle turns it into `ends`.
 */
export type StylePatch = Partial<Style> & { end?: { at: 0 | 1; to: LineEnd } };

/** Style `s` with `patch` over it, an end set on `s`'s own ends (docs/review-full.md, 64). */
export function applyStyle(s: Style, patch: StylePatch): Style {
  const { end, ...rest } = patch;
  const next: Style = { ...s, ...rest };
  if (end) {
    const ends = arrowEnds(next);
    ends[end.at] = end.to;
    next.ends = ends;
  }
  return next;
}

export type Align = "left" | "center" | "right";

export interface TextStyle {
  /** Points. */
  size: number;
  colour: Rgb;
  // The rest arrived later, so older recovery files lack them: read them through fullText().
  family?: Family;
  bold?: boolean;
  italic?: boolean;
  align?: Align;
  underline?: boolean;
  strike?: boolean;
  /** Line spacing as a multiple of the size. */
  spacing?: number;
}

export const SPACINGS = [1, 1.2, 1.5, 2];

/** A text style with every setting filled in. */
export function fullText(t: TextStyle): Required<TextStyle> {
  return {
    size: t.size,
    colour: t.colour,
    family: t.family === "times" || t.family === "courier" ? t.family : "helvetica",
    bold: t.bold === true,
    italic: t.italic === true,
    align: t.align === "center" || t.align === "right" ? t.align : "left",
    underline: t.underline === true,
    strike: t.strike === true,
    spacing: typeof t.spacing === "number" && t.spacing >= 0.8 && t.spacing <= 3 ? t.spacing : 1.2,
  };
}

/** The font a text style uses. */
export const faceOf = (t: TextStyle): Face => {
  const f = fullText(t);
  return { family: f.family, bold: f.bold, italic: f.italic };
};

export interface MarkupMeta {
  author: string;
  /** ISO timestamps. */
  created: string;
  modified: string;
}

/** What every markup has, whatever its kind. */
export interface MarkupBase {
  /** Unique; written into the file as /NM so a saved markup can be found again. */
  id: string;
  page: number;
  style: Style;
  meta: MarkupMeta;
}

/**
 * Every kind of markup, by name. Empty here: each kind's file under kinds/ adds itself with
 * `declare module "../base" { interface MarkupKinds { name: ItsMarkup } }`, so adding a kind
 * never edits this file.
 */
export interface MarkupKinds {}

export type Markup = MarkupKinds[keyof MarkupKinds];
export type MarkupKind = Markup["kind"];
/** A markup of one kind. */
export type MarkupOf<K extends MarkupKind> = Extract<Markup, { kind: K }>;

export const RED: Rgb = [0.85, 0.1, 0.1];
export const BLACK: Rgb = [0, 0, 0];
export const WHITE: Rgb = [1, 1, 1];

/** The agreed starting line style (docs/editing-phase2-scope.md, "Assumed" 5); kinds vary it. */
export const LINE_STYLE: Style = { stroke: RED, width: 1.5, fill: null, opacity: 1, fillOpacity: 1, dash: null };

/** A style's fill opacity (styles saved before line and fill were split had only one). */
export const fillOpacity = (s: Style): number => (typeof s.fillOpacity === "number" ? s.fillOpacity : s.opacity);

/** Plain values (numbers, strings, arrays and objects of them) equal by value; a missing key is undefined. */
function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) || Array.isArray(b)) return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => sameValue(x, b[i]));
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  const ra = a as Record<string, unknown>, rb = b as Record<string, unknown>;
  return [...new Set([...Object.keys(ra), ...Object.keys(rb)])].every((k) => sameValue(ra[k], rb[k]));
}

/**
 * Two styles that look the same, each read as it's drawn (an older one's fill opacity, an
 * arrow's default ends), so a restyle to what a markup already has is no change at all
 * (docs/review-full.md, 74).
 */
export const sameStyle = (a: Style, b: Style): boolean =>
  sameValue({ ...a, fillOpacity: fillOpacity(a), ends: arrowEnds(a) }, { ...b, fillOpacity: fillOpacity(b), ends: arrowEnds(b) });

/** Two text styles that look the same, each with its settings filled in (docs/review-full.md, 74). */
export const sameTextStyle = (a: TextStyle, b: TextStyle): boolean => sameValue(fullText(a), fullText(b));

export const DEFAULT_TEXT: TextStyle = { size: 10, colour: BLACK, family: "helvetica", bold: false, italic: false, align: "left", underline: false, strike: false, spacing: 1.2 };

let counter = 0;
/** A markup id: unique within the session and across files ("vellum-" + time + counter). */
export function newId(now = Date.now()): string {
  counter = (counter + 1) % 1e6;
  return `vellum-${now.toString(36)}-${counter.toString(36)}-${Math.floor(Math.random() * 36 ** 4).toString(36)}`;
}

export function normRect(r: Rect): Rect {
  return [Math.min(r[0], r[2]), Math.min(r[1], r[3]), Math.max(r[0], r[2]), Math.max(r[1], r[3])];
}
