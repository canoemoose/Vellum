// Print waits for the title-block reads of the pages it places, in manual layout as in auto
// (docs/review-full.md, 16).

import { describe, expect, it } from "vitest";
import { pendingScaleReads } from "./sources";
import { type ManualLayout, withDrawingScales } from "./model/manual";

describe("pendingScaleReads (review 16)", () => {
  const docs = [
    { docId: 1, scalePending: (p: number) => p === 2 || p === 3 },
    { docId: 2, scalePending: () => false },
  ];

  it("counts each placed page still being read, once", () => {
    const refs = [
      { docId: 1, page: 0 },
      { docId: 1, page: 2 },
      { docId: 1, page: 2 }, // the same page twice (tiled, or cropped twice)
      { docId: 1, page: 3 },
      { docId: 2, page: 5 },
    ];
    expect(pendingScaleReads(refs, docs)).toBe(2);
  });

  it("covers a manual layout's items", () => {
    const ref = (page: number) => ({ docId: 1, page, path: "a.pdf", kind: "pdf" as const, title: "a.pdf", w: 100, h: 100, drawingScale: 500 });
    const item = (id: number, page: number) => ({ id, ref: ref(page), crop: null, x: 0, y: 0, scale: 1, rotation: 0 });
    const l = { sheets: [{ items: [item(1, 0), item(2, 2)] }] } as unknown as ManualLayout;
    expect(pendingScaleReads(l.sheets.flatMap((s) => s.items.map((it) => it.ref)), docs)).toBe(1);
    // Once read, the placed page takes its own scale (its label follows; its size stays).
    const next = withDrawingScales(l, (_d, page) => (page === 2 ? 100 : 500));
    expect(next.sheets[0].items[1].ref.drawingScale).toBe(100);
    expect(next.sheets[0].items[0]).toBe(l.sheets[0].items[0]);
  });
});
