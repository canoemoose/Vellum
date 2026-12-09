import { describe, expect, it } from "vitest";
import { type FileInfo, copyBlocked, copyName, forbidsComments, recoveryKey, saveConfirmation, unsavedMessage } from "./save";
import { sanitisePrefs, confirm, styleFor, defaultPrefs } from "../markup/prefs";

const plain: FileInfo = { bytes: 1, objects: 1, pages: 1, xrefStream: false, encryption: null, permissions: null, recovered: false, signatures: 0, docmdp: null, loadMs: 1 };

describe("first-save confirmation", () => {
  it("says an ordinary save appends and changes nothing else", () => {
    const c = saveConfirmation("plan.pdf", plain);
    expect(c.kind).toBe("append");
    expect(c.message).toContain("nothing already in it changes");
    expect(c.warnings).toEqual([]);
    expect(c.note).toBeNull();
  });

  it("says a malformed file is rewritten", () => {
    const c = saveConfirmation("plan.pdf", { ...plain, recovered: true });
    expect(c.kind).toBe("rewrite");
    expect(c.message).toContain("This file has errors; saving rewrites it.");
  });

  it("warns about certified files and files that forbid comments, and notes signatures", () => {
    expect(saveConfirmation("a.pdf", { ...plain, signatures: 1, docmdp: 2 }).warnings[0]).toContain("form filling only");
    expect(saveConfirmation("a.pdf", { ...plain, signatures: 1, docmdp: 1 }).warnings[0]).toContain("no changes allowed");
    const allowed = saveConfirmation("a.pdf", { ...plain, signatures: 1, docmdp: 3 });
    expect(allowed.warnings).toEqual([]);
    expect(allowed.note).toContain("signature stays valid");
    const locked = { ...plain, encryption: "V5 R6", permissions: -1068 };
    expect(forbidsComments(locked)).toBe(true);
    expect(forbidsComments({ ...locked, permissions: -1028 })).toBe(false);
    expect(saveConfirmation("a.pdf", locked).warnings[0]).toContain("comments shouldn't be added");
  });
});

describe("keys and names", () => {
  it("makes recovery keys that are safe file names and differ per file", () => {
    const a = recoveryKey("c:/drawings/a.pdf");
    expect(a).toMatch(/^m-[0-9a-f]{16}$/);
    expect(recoveryKey("c:/drawings/b.pdf")).not.toBe(a);
    expect(recoveryKey("c:/drawings/a.pdf")).toBe(a);
  });

  it("asks about unsaved files by name", () => {
    expect(unsavedMessage(["a.pdf"])).toBe("Save your markups on a.pdf before closing?");
    expect(unsavedMessage(["a", "b", "c", "d", "e", "f"])).toContain("6 files have unsaved markups: a, b, c and 3 more");
  });

  it("suggests a name for a copy", () => {
    expect(copyName("C:\\x\\Stage plan.PDF")).toBe("Stage plan (marked up).pdf");
    expect(copyName("C:/x/scan")).toBe("scan (marked up).pdf");
  });
});

describe("markup preferences", () => {
  it("keeps good values and drops bad ones", () => {
    const p = sanitisePrefs({
      styles: { rect: { stroke: [0, 0, 1], width: 3, fill: null, opacity: 0.5, dash: [4, 3] }, arrow: { stroke: [9, 9, 9], width: -1 } },
      text: { size: 1000, colour: [1, 0, 0] },
      confirmed: ["a", 3, "b"],
      author: "  Crew lead  ",
    });
    expect(p.styles.rect).toEqual({ stroke: [0, 0, 1], width: 3, fill: null, opacity: 0.5, fillOpacity: 0.5, dash: [4, 3] });
    expect(p.styles.arrow!.stroke).toEqual(styleFor(defaultPrefs(), "arrow").stroke);
    expect(p.texts.text!.size).toBe(10);
    expect(p.texts.text!.colour).toEqual([1, 0, 0]);
    expect(p.confirmed).toEqual(["a", "b"]);
    expect(p.author).toBe("Crew lead");
    expect(sanitisePrefs("rubbish")).toEqual(defaultPrefs());
  });

  it("remembers confirmed files once each", () => {
    const p = confirm(confirm(defaultPrefs(), "a"), "a");
    expect(p.confirmed).toEqual(["a"]);
  });
});

// Existing annotations (phase 7b)
import { forbidsChanges, unlockWarnings, winAnsiWarning } from "./save";
import { outsideWinAnsi } from "../markup/fonts";

describe("unlocking Edit file", () => {
  it("goes ahead without a word on an ordinary file", () => {
    expect(unlockWarnings("plan.pdf", plain)).toEqual([]);
    expect(unlockWarnings("plan.pdf", null)).toEqual([]);
  });

  it("says so if the file is signed, certified, or asks not to be changed", () => {
    expect(unlockWarnings("a.pdf", { ...plain, signatures: 1 })[0]).toContain("a.pdf is signed");
    expect(unlockWarnings("a.pdf", { ...plain, signatures: 1, docmdp: 1 })[0]).toContain("certified (no changes allowed)");
    expect(unlockWarnings("a.pdf", { ...plain, signatures: 1, docmdp: 2 })).toHaveLength(1);
    // /P without "modify" (8) or without "comments" (32).
    const all = -4;
    expect(forbidsChanges({ ...plain, encryption: "V2 R3", permissions: all })).toBe(false);
    expect(forbidsChanges({ ...plain, encryption: "V2 R3", permissions: all & ~8 })).toBe(true);
    expect(forbidsChanges({ ...plain, encryption: "V2 R3", permissions: all & ~32 })).toBe(true);
    expect(forbidsChanges({ ...plain, permissions: 0 })).toBe(false); // not encrypted: no permissions apply
    expect(unlockWarnings("a.pdf", { ...plain, encryption: "V2 R3", permissions: all & ~8 })).toEqual(["a.pdf's permissions ask for it not to be changed."]);
  });
});

describe("text other PDF apps can't show (review 0.2.0, 12)", () => {
  const add = (subtype: string, contents: string) => ({ op: "add", spec: { subtype, contents } });
  it("names the characters a save would draw as ? for other apps", () => {
    expect(winAnsiWarning([add("FreeText", "Δ 5 mm ✓ ≥ 3 → Ø ★ ✓")])).toBe('Other PDF apps will show ✓ ★ as "?" in your markups. Vellum goes on showing them as typed.');
    expect(winAnsiWarning([add("FreeText", "✓")])).toContain("showing it as typed");
    expect(outsideWinAnsi("Café £5 – “ok” ½")).toEqual([]);
  });
  it("says nothing for plain text, or for text that's never drawn (a note, a highlight's comment)", () => {
    expect(winAnsiWarning([add("FreeText", "Check the bolts, 25 °C")])).toBeNull();
    expect(winAnsiWarning([add("Text", "Δ"), add("Highlight", "Ω"), { op: "delete" }])).toBeNull();
  });
  it("keeps the list short", () => {
    expect(winAnsiWarning([add("FreeText", "ЖЗИЙКЛ")])).toContain("Ж З И Й К …");
  });
  it("says nothing for what the standard Symbol font writes: Greek, maths, arrows (0.2.2 scope, B, D3)", () => {
    expect(winAnsiWarning([add("FreeText", "Δ = 12 mm, R = 4.7 kΩ; αβγδεζ ≥ ≤ ≠ ≈ ∞ √ ∑ ∠ → ⇒")])).toBeNull();
    expect(winAnsiWarning([add("Line", "Δ = 11.29 m")])).toBeNull();
  });
});

import { nonFiniteMarkup } from "./save";
import { kindOf } from "../markup/kinds";
import type { Markup } from "../markup/base";

describe("a dot Shift-resized, and a markup that isn't numbers (review 7)", () => {
  const meta = { author: "T", created: "2026-11-28T00:00:00Z", modified: "2026-11-28T00:00:00Z" };
  const dot = (kind: "ink" | "highlighter") =>
    ({ id: "d", page: 2, kind, strokes: [[[100, 100]]], style: kindOf(kind).defaultStyle(), meta }) as unknown as Markup;

  for (const kind of ["ink", "highlighter"] as const) {
    it(`a one-point ${kind} stroke Shift-dragged by a corner keeps every point finite`, () => {
      const def = kindOf(kind) as unknown as { dragHandle: (m: Markup, h: string, p: [number, number], c: boolean, min: number) => Markup };
      for (const h of ["se", "nw", "ne", "sw"]) {
        const m = def.dragHandle(dot(kind), h, [140, 130], true, 1) as unknown as { strokes: number[][][] };
        expect(m.strokes.flat(2).every(Number.isFinite)).toBe(true);
      }
    });
  }

  it("refuses a markup holding NaN at save, by name and page", () => {
    const bad = { ...dot("ink"), strokes: [[[NaN, 100]]] } as unknown as Markup;
    expect(nonFiniteMarkup([dot("ink")])).toBeNull();
    const why = nonFiniteMarkup([dot("ink"), bad]);
    expect(why).toContain("pen markup on page 3");
    expect(why).toContain("isn't a number");
    expect(nonFiniteMarkup([{ ...dot("ink"), strokes: [[[Infinity, 1]]] } as unknown as Markup])).not.toBeNull();
  });
});

import { stampTexts } from "./save";
import { pdfString, wrap } from "../markup/fonts";

describe("text that saves as \"?\" without the warning (review 19)", () => {
  const meta = { author: "T", created: "2026-11-28T00:00:00Z", modified: "2026-11-28T00:00:00Z" };
  const stamp = (sub: string) =>
    ({ id: "s", page: 0, kind: "stamp", rect: [0, 0, 100, 40], content: { type: "text", label: "APPROVED", sub, colour: [0, 0.5, 0] }, style: kindOf("stamp").defaultStyle(), meta }) as unknown as Markup;

  it("names a text stamp's filled-in author in the warning", () => {
    const changes = [{ op: "add", spec: { subtype: "Stamp", contents: null } }];
    expect(winAnsiWarning(changes, stampTexts([stamp("Dvořák, 28 Nov 2026")]))).toContain("ř");
    expect(winAnsiWarning(changes, stampTexts([stamp("Pat, 28 Nov 2026")]))).toBeNull();
  });

  it("writes a tab or a thin space as a plain space, in the file and on screen, and doesn't warn about it", () => {
    expect(pdfString("Door\tD01")).toBe("Door D01");
    expect(pdfString("12\u2009500")).toBe("12 500");
    expect(pdfString("no\u00a0break")).toBe("no\\240break");
    expect(wrap("Door\tD01", 1000, 10)).toEqual(["Door D01"]);
    expect(winAnsiWarning([{ op: "add", spec: { subtype: "FreeText", contents: "Door\tD01 \u2009 \u3000x" } }])).toBeNull();
  });
});

import { saveFirstQuestion } from "./save";
import { jobItem } from "../print/model/job";
import { pageRef } from "../print/sources";

describe("Save first? before Print, Save as PDF and Export pages (review 8)", () => {
  it("asks only when the tab in front has unsaved markups", () => {
    expect(saveFirstQuestion(null, "print")).toBeNull();
    expect(saveFirstQuestion({ title: "A.pdf", kind: "pdf", dirty: false }, "print")).toBeNull();
    const q = saveFirstQuestion({ title: "A.pdf", kind: "pdf", dirty: true }, "print");
    expect(q?.canSave).toBe(true);
    expect(q?.message).toContain("A.pdf has unsaved markups");
    // Export: saving doesn't bring markups in (they're hidden in the document it renders), so
    // no Save; asked too when markups saved this session are drawn over the file.
    expect(saveFirstQuestion({ title: "A.pdf", kind: "pdf", dirty: true }, "export")).toMatchObject({ canSave: false });
    expect(saveFirstQuestion({ title: "A.pdf", kind: "pdf", dirty: false, drawnOver: true }, "export")?.message).toContain("open it again");
    expect(saveFirstQuestion({ title: "A.pdf", kind: "pdf", dirty: false, drawnOver: false }, "export")).toBeNull();
    // An image's markups can't be saved: say so, offering no Save.
    expect(saveFirstQuestion({ title: "B.png", kind: "image", dirty: true }, "print")?.canSave).toBe(false);
  });

  it("gives a protected file's password to the job, for the composer's private reopen", () => {
    const info = { kind: "pdf", sizes: [{ w: 100, h: 100 }] } as never;
    const doc = { docId: 1, path: "C:/a.pdf", title: "a.pdf", info, password: "pw", scaleOf: () => null, scalePending: () => false };
    expect(jobItem(pageRef(doc, 0), null, 0, 0, 1, 0).password).toBe("pw");
    expect("password" in jobItem(pageRef({ ...doc, password: null }, 0), null, 0, 0, 1, 0)).toBe(false);
  });
});

describe("Save a copy after a failed reopen (docs/review-full.md, 135)", () => {
  it("goes ahead with a document open", () => {
    expect(copyBlocked({ docOpen: true, missingFrames: [3] })).toBeNull();
  });

  it("goes ahead with no document when every changed page's frame is in hand", () => {
    expect(copyBlocked({ docOpen: false, missingFrames: [] })).toBeNull();
  });

  it("says why, naming the pages, when a frame is missing and there's no document", () => {
    expect(copyBlocked({ docOpen: false, missingFrames: [2] })).toMatch(/page 3 need it/);
    expect(copyBlocked({ docOpen: false, missingFrames: [4, 0, 1] })).toMatch(/pages 1, 2 and 5 need it/);
  });
});
