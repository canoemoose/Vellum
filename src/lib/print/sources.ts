// What the Pages choice means: the list of pages (or page regions) to lay out, from the
// shell's PrintContext. Pure apart from the types.

import type { PageRect, PickedRect, PrintContext, PrintDoc } from "./context";
import type { Source } from "./model/auto";
import type { PageRef } from "./model/job";
import { parseRange } from "./model/pages";
import type { PagesMode } from "./model/settings";

export function pageRef(doc: PrintDoc, page: number): PageRef {
  const s = doc.info.sizes[page] ?? doc.info.sizes[0] ?? { w: 595, h: 842 };
  return {
    docId: doc.docId,
    page,
    path: doc.path,
    ...(doc.password ? { password: doc.password } : {}),
    kind: doc.info.kind,
    title: doc.title,
    w: s.w,
    h: s.h,
    drawingScale: doc.scaleOf(page),
  };
}

export function activeDoc(ctx: Pick<PrintContext, "docs" | "activeDocId">): PrintDoc | null {
  return ctx.docs.find((d) => d.docId === ctx.activeDocId) ?? ctx.docs[0] ?? null;
}

function regionSource(doc: PrintDoc, r: PageRect): Source {
  return { ref: pageRef(doc, r.page), crop: { x0: r.x0, y0: r.y0, x1: r.x1, y1: r.y1 } };
}

export type SourcesResult = { ok: true; sources: Source[] } | { ok: false; error: string };

export function pickSources(
  ctx: Pick<PrintContext, "docs" | "activeDocId" | "currentPage" | "viewRect">,
  mode: PagesMode,
  range: string,
  marquee: PickedRect | null,
): SourcesResult {
  const doc = activeDoc(ctx);
  if (!doc) return { ok: false, error: "No document is open" };
  const n = doc.info.numPages;
  const page = Math.min(Math.max(0, ctx.currentPage), n - 1);
  switch (mode) {
    case "all":
      return { ok: true, sources: Array.from({ length: n }, (_, i) => ({ ref: pageRef(doc, i), crop: null })) };
    case "current":
      return { ok: true, sources: [{ ref: pageRef(doc, page), crop: null }] };
    case "range": {
      const r = parseRange(range, n);
      return r.ok ? { ok: true, sources: r.pages.map((p) => ({ ref: pageRef(doc, p), crop: null })) } : r;
    }
    case "view":
      return ctx.viewRect ? { ok: true, sources: [regionSource(doc, ctx.viewRect)] } : { ok: false, error: "Nothing of the page is on screen." };
    case "marquee":
      if (!marquee) return { ok: false, error: "Drag an area on the page." };
      // Dragged after switching tab while the dialog was hidden: its page and points belong to
      // another document (docs/review-full.md, 90).
      if (marquee.docId !== doc.docId) return { ok: false, error: `The area was dragged on another tab. Drag a new area on ${doc.title}.` };
      return { ok: true, sources: [regionSource(doc, marquee)] };
  }
}

/** "Hall 3 — Stage Plan Rev C.pdf" without the extension, for default file names. */
export function stem(title: string): string {
  return title.replace(/\.[^.\\/]+$/, "");
}

/**
 * What to say when pages placed in the job come from other tabs with unsaved markups, which
 * aren't in the print, or null. "Save first?" asked only about the tab in front as Print opened;
 * manual layout can place pages from any tab (docs/review-full.md, 8, the part left; 0.2.1
 * scope, L3). A save works on the tab in front, so the dialog says so rather than offering one.
 */
export function unsavedInJob(refs: readonly { docId: number }[], docs: readonly Pick<PrintDoc, "docId" | "title" | "unsaved">[]): string | null {
  const titles: string[] = [];
  for (const r of refs) {
    const d = docs.find((x) => x.docId === r.docId);
    if (d?.unsaved && !titles.includes(d.title)) titles.push(d.title);
  }
  if (!titles.length) return null;
  const names = titles.length === 1 ? titles[0] : `${titles.slice(0, -1).join(", ")} and ${titles[titles.length - 1]}`;
  return `Unsaved markups on ${names} aren't in the print. Save ${titles.length === 1 ? "it" : "them"} in ${titles.length === 1 ? "its tab" : "their tabs"} first to include them.`;
}

/**
 * How many of the pages `refs` places are still waiting for their title block to be read
 * (each page once). Print waits for them, in auto and in manual layout alike: until its own is
 * read, a page has page 1's scale (docs/review-full.md, 16).
 */
export function pendingScaleReads(refs: readonly { docId: number; page: number }[], docs: readonly Pick<PrintDoc, "docId" | "scalePending">[]): number {
  const seen = new Set<string>();
  let n = 0;
  for (const r of refs) {
    const k = `${r.docId}:${r.page}`;
    if (seen.has(k)) continue;
    seen.add(k);
    if (docs.find((d) => d.docId === r.docId)?.scalePending?.(r.page)) n++;
  }
  return n;
}
