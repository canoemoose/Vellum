// The annotation spec the backend writes (src-tauri/src/annot/spec.rs), in PDF user space, and
// the small pieces each kind uses to fill in its part of one. spec.ts builds the common part
// and hands the rest to the kind's file under kinds/. Pure, and a leaf: never imports a kind.

import { type LineEnd, type Pt, type Style, arrowEnds } from "./base";
import { type Frame, toUser } from "./pdf";

export interface AnnotSpec {
  page: number;
  nm: string;
  subtype: string;
  rect: [number, number, number, number];
  appearance: {
    ops: string;
    bbox: [number, number, number, number];
    opacity: number | null;
    fillOpacity: number | null;
    /** Every graphics state the operators name, [/CA, /ca] for /GS0, /GS1… (docs/review-full.md, 21). */
    states?: [number, number][];
    fonts: Record<string, string>;
    // Stamps: images the operators draw, by resource name (the same hash is written once).
    images?: Record<string, { hash: string; png: string }>;
  };
  author?: string;
  modified?: string;
  created?: string;
  contents?: string;
  flags?: number;
  colour?: [number, number, number];
  interior?: [number, number, number];
  opacity?: number;
  borderWidth?: number;
  dash?: number[];
  line?: [number, number, number, number];
  lineEnds?: string[];
  vertices?: number[];
  ink?: number[][];
  cloud?: number;
  intent?: string;
  defaultAppearance?: string;
  defaultStyle?: string;
  quadding?: number;
  inset?: [number, number, number, number];
  rotate?: number;
  callout?: number[];
  /**
   * Vellum's own copy of the markup (reedit.ts), written as the private key /Vellum_Markup
   * beside the standard ones. Other apps ignore it.
   */
  vellum?: string;
  // Measuring
  /** A dimension's /Measure dictionary (dimension.ts MeasureSpec). */
  measure?: { ratio: string; unit: string; factor: number; precision: number };
  /** On a redraw, keep the file's own /Measure (docs/review-full.md, 143). */
  keepMeasure?: boolean;
  /** /Cap true and /CP /Top: a Line dimension shows its value as a caption above it. */
  caption?: boolean;
  // Dimensions (stage 5)
  /** A Line dimension pulled off its points: [/LL, /LLE, /LLO], user space units. */
  leader?: [number, number, number];
  /** /CO: its caption moved from the normal place, [along the line, square to it]. */
  captionOffset?: [number, number];

  // Stamps
  /** /Name of a Stamp annotation ("Approved", "Signature"). */
  stampName?: string;

  // Text markups
  /** The blend mode of the appearance's /GS0 (/BM), e.g. "Multiply" for highlights. */
  blend?: string;
  /** /QuadPoints for text markups: x1 y1 ... x4 y4 per quad, in user space. */
  quadPoints?: number[];
  /** /Name: a note's icon ("Comment", "Note"...). */
  icon?: string;

  // Existing annotations (phase 7b)
  /** The annotation this replaces, by its position in the page's /Annots as read: one from the file whose /NM isn't its id. */
  at?: number;

  // Notes (tool consistency stage 7)
  /**
   * A note's pop-up, written as a Popup annotation beside it (/Parent to the note, the note's
   * /Popup to it, not printed): /Rect in user space, /Open true when the note is pinned open.
   */
  popup?: { rect: [number, number, number, number]; open: boolean };
}

export type Change =
  | { op: "add"; spec: AnnotSpec }
  | { op: "replace"; spec: AnnotSpec }
  | { op: "delete"; page: number; nm: string; at?: number }
  // Existing annotations: one Vellum can't redraw, moved by (dx, dy) in user space, appearance and all.
  | { op: "move"; page: number; nm: string; at?: number; dx: number; dy: number; modified?: string }
  // Stamps: drawn into the page's content instead of added as an annotation (a baked signature).
  | { op: "bake"; spec: AnnotSpec };

/** "D:20261114120000Z" from an ISO time. */
export function pdfDate(iso: string): string {
  const d = new Date(iso);
  const p = (v: number) => String(v).padStart(2, "0");
  return `D:${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`;
}

/** Each line end as PDF names it (/LE). */
export const LE: Record<LineEnd, string> = { none: "None", open: "OpenArrow", filled: "ClosedArrow", dot: "Circle", bar: "Butt", slash: "Slash" };

/** Rounded to a thousandth (keeps the file small; far below anything visible). */
export const r3 = (v: number) => Math.round(v * 1000) / 1000;

/** Page points in user space, flattened to x, y, x, y... (/Vertices, /InkList). */
export const userPoints = (f: Frame, pts: Pt[]) => pts.flatMap((p) => toUser(f, p[0], p[1]).map(r3));

/** "#RRGGBB". */
export const hex = (c: [number, number, number]) => "#" + c.map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("").toUpperCase();

/** /RD: how far `inner` (user space) sits inside /Rect `box`, each side. */
export function boxInset(inner: [number, number, number, number], box: [number, number, number, number]): [number, number, number, number] {
  return [inner[0] - box[0], inner[1] - box[1], box[2] - inner[2], box[3] - inner[3]].map((v) => r3(Math.max(0, v))) as [number, number, number, number];
}

/**
 * /LE for a line with ends, and /IC: filled heads and dots are filled with the line's colour
 * (as PDF draws them); otherwise a line has no interior.
 */
export function lineEndsSpec(spec: { lineEnds?: string[]; interior?: [number, number, number] }, s: Style): void {
  const ends = arrowEnds(s);
  spec.lineEnds = ends.map((e) => LE[e]);
  if (ends.some((e) => e === "filled" || e === "dot")) spec.interior = s.stroke;
  else delete spec.interior;
}
