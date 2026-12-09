// Opening a file leaves its measurements alone (docs/review-full.md, 1): those that came with
// the file keep the scale saved with them until a scale is changed by hand in the session.
// followScales as the app's re-value effect runs it, against a MarkupDoc read as a file reads.

import { afterEach, describe, expect, it } from "vitest";
import type { Markup, MarkupKind, MarkupOf } from "./base";
import { toSpec } from "./spec";
import type { Frame } from "./pdf";
import { type PageMeasure, setMeasureSource } from "./measure";
import { type FileAnnot, type PageAnnots, fromFile } from "./fileAnnots";
import { followScales, newScaleWatch } from "./measurements";
import { kindOf } from "./kinds";
import { MarkupDoc } from "../engine/markupDoc";

const F: Frame = { quarterTurns: 0, bbox: [0, 0, 1191, 842] };
const meta = { author: "Tester", created: "2026-11-15T10:00:00Z", modified: "2026-11-15T10:00:00Z" };
const fmt = { units: "auto" as const, decimals: 2 };

function len(id: string, scale: number | undefined): MarkupOf<"measureLength"> {
  return {
    id, page: 0, kind: "measureLength" as MarkupKind, style: kindOf("measureLength").defaultStyle(), meta,
    ...(scale === undefined ? {} : { scale, userUnit: 1 }), fmt, labelSize: 8, from: [300, 300], to: [500, 300], offset: 0, ends: "bar", font: "helvetica",
  } as unknown as MarkupOf<"measureLength">;
}

/** As annot_read gives it back: Vellum's own (with its entry), or another app's line dimension. */
function annot(m: Markup, index: number, other = false): FileAnnot {
  const s = toSpec(m, F);
  return {
    index, subtype: s.subtype, nm: m.id, rect: s.rect, flags: 4, colour: [0, 0, 1], interior: null, opacity: null,
    borderWidth: 0.75, dash: null, cloud: null, line: s.line ?? null, lineEnds: s.lineEnds ?? null, vertices: null, ink: null, quadPoints: null,
    callout: null, inset: null, intent: other ? "LineDimension" : (s.intent ?? null), contents: s.contents ?? null,
    author: other ? null : (s.author ?? null), modified: other ? null : (s.modified ?? null), created: null, defaultAppearance: null, defaultStyle: null,
    quadding: null, name: null, rotate: null, vellum: other ? null : (s.vellum ?? null), measured: true, leader: s.leader ?? null, captionOffset: null,
  };
}

/** A tab's markups read from a file holding a Vellum measurement at 1:50 and another app's dimension. */
function opened() {
  const doc = new MarkupDoc();
  doc.frames.set(0, F);
  const list = fromFile({ page: 0, frame: F, annots: [annot(len("ours", 50), 0), annot(len("x", 50), 1, true)] } as PageAnnots, new Set());
  doc.adoptFile(list);
  return doc;
}

/** One pass of the app's effect: re-value, and if anything changed, replace with no undo step. */
function pass(doc: MarkupDoc, watch: ReturnType<typeof newScaleWatch>, userSig: string, ratio: number | null) {
  const pageOf = (): PageMeasure => ({ ratio, userUnit: 1 });
  setMeasureSource({ page: pageOf, format: () => fmt, labelSize: () => 8 });
  const r = followScales(doc.markups, watch, userSig, pageOf, (id) => doc.cameWithFile.has(id));
  if (r.markups !== doc.markups) doc.history.replace(r.markups);
  return r.changed;
}

const scaleOf = (doc: MarkupDoc, id: string) => (doc.markups.find((m) => m.id === id) as { scale?: number | null }).scale;

afterEach(() => setMeasureSource({ page: () => ({ ratio: null, userUnit: 1 }), format: () => fmt, labelSize: () => 8 }));

describe("measurements from the file (review 1)", () => {
  it("reads them in as saved: ours at 1:50, the other app's with no scale of its own", () => {
    const doc = opened();
    expect(scaleOf(doc, "ours")).toBe(50);
    expect(scaleOf(doc, "x")).toBeUndefined();
    expect(doc.dirty).toBe(false);
  });

  it("leaves them alone on open when the page has no scale: still 1:50, tab clean, nothing lifted", () => {
    const doc = opened();
    const w = newScaleWatch();
    expect(pass(doc, w, "none", null)).toBe(0);
    expect(scaleOf(doc, "ours")).toBe(50);
    expect(scaleOf(doc, "x")).toBeUndefined();
    expect(doc.dirty).toBe(false);
    expect(doc.toLift()).toEqual([]);
  });

  it("leaves them alone while the page borrows page 1's scale, and when its title block arrives", () => {
    const doc = opened();
    const w = newScaleWatch();
    pass(doc, w, "none", 500); // borrowed, or pending
    pass(doc, w, "none", 200); // its own title block read: not a change by hand
    expect(scaleOf(doc, "ours")).toBe(50);
    expect(doc.dirty).toBe(false);
    expect(doc.toLift()).toEqual([]);
  });

  it("re-values both once a scale is changed by hand, and says how many", () => {
    const doc = opened();
    const w = newScaleWatch();
    pass(doc, w, "none", null);
    expect(pass(doc, w, "manual 100", 100)).toBe(2);
    expect(scaleOf(doc, "ours")).toBe(100);
    expect(scaleOf(doc, "x")).toBe(100);
    expect(doc.dirty).toBe(true);
    // An undo that brings back the old values: they follow the page again.
    doc.history.replace(opened().markups);
    expect(pass(doc, w, "manual 100", 100)).toBe(2);
    expect(scaleOf(doc, "ours")).toBe(100);
  });

  it("a change by hand on another page leaves this page's alone", () => {
    const doc = opened();
    const w = newScaleWatch();
    pass(doc, w, "none", 500);
    // Page 3 set to 1:20: page 0 (where these are) still at 500.
    expect(pass(doc, w, "page 3 at 20", 500)).toBe(0);
    expect(scaleOf(doc, "ours")).toBe(50);
  });

  it("one drawn in the session follows its page as before, title block or not", () => {
    const doc = opened();
    doc.history.push([...doc.markups, len("new", 500)]);
    const w = newScaleWatch();
    pass(doc, w, "none", 500);
    expect(pass(doc, w, "none", 200)).toBe(1);
    expect(scaleOf(doc, "new")).toBe(200);
    expect(scaleOf(doc, "ours")).toBe(50);
  });
});

describe("a read-only measurement from the file (/F 64)", () => {
  it("is never re-valued, even when a scale is changed by hand under it", () => {
    const doc = new MarkupDoc();
    doc.frames.set(0, F);
    doc.adoptFile(fromFile({ page: 0, frame: F, annots: [{ ...annot(len("fixed", 50), 0, true), flags: 64 }, annot(len("x", 50), 1, true)] } as PageAnnots, new Set()));
    const w = newScaleWatch();
    const passRo = (sig: string, ratio: number) => {
      const pageOf = (): PageMeasure => ({ ratio, userUnit: 1 });
      setMeasureSource({ page: pageOf, format: () => fmt, labelSize: () => 8 });
      const r = followScales(doc.markups, w, sig, pageOf, (id) => doc.cameWithFile.has(id), (id) => !!doc.files.get(id)?.readOnly);
      if (r.markups !== doc.markups) doc.history.replace(r.markups);
      return r.changed;
    };
    passRo("none", 500);
    expect(passRo("manual 100", 100)).toBe(1);
    expect(scaleOf(doc, "x")).toBe(100);
    expect(scaleOf(doc, "fixed")).toBeUndefined();
  });
});
