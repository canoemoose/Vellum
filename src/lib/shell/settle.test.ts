// docs/review-full.md, 135: a tab whose file couldn't be shown again after a save can't Save,
// so closing it (or the window, or an update) offers Save a copy in its place.

import { describe, expect, it } from "vitest";
import { type SettleDeps, settleAll, settleTab } from "./settle";

type T = { id: number; dirty: boolean; shown: boolean };

function app(tabs: T[], answer: string | null, copyOk = true) {
  let active = tabs[0]?.id ?? null;
  const log: string[] = [];
  const asked: string[][] = [];
  const deps: SettleDeps<T> = {
    dirty: (t) => t.dirty,
    canSave: (t) => t.shown,
    activeId: () => active,
    activate: async (id) => void (active = id),
    ask: async (_, buttons) => {
      asked.push(buttons);
      return answer;
    },
    saveActive: async () => {
      const t = tabs.find((x) => x.id === active)!;
      log.push(`save ${active}`);
      return t.shown; // as App: Save returns false, saying nothing, with no document
    },
    saveCopy: async () => {
      log.push(`copy ${active}`);
      return copyOk;
    },
    discard: (t) => void log.push(`discard ${t.id}`),
  };
  return { deps, log, asked, front: (id: number) => (active = id) };
}

describe("settleTab: a tab that can't save (review 135)", () => {
  it("offers Save a copy instead of Save, and closes once the copy is written", async () => {
    const t = { id: 1, dirty: true, shown: false };
    const a = app([t], "Save a copy…");
    expect(await settleTab(t, a.deps)).toBe(true);
    expect(a.asked).toEqual([["Save a copy…", "Don't save", "Cancel"]]);
    expect(a.log).toEqual(["copy 1"]);
  });

  it("keeps the tab when the copy isn't written (cancelled or failed)", async () => {
    const t = { id: 1, dirty: true, shown: false };
    const a = app([t], "Save a copy…", false);
    expect(await settleTab(t, a.deps)).toBe(false);
    expect(a.log).toEqual(["copy 1"]);
  });

  it("asks about the tab once it's in front, and copies that tab", async () => {
    const t1 = { id: 1, dirty: true, shown: true };
    const t2 = { id: 2, dirty: true, shown: false };
    const a = app([t1, t2], "Save a copy…");
    expect(await settleTab(t2, a.deps)).toBe(true);
    expect(a.asked[0][0]).toBe("Save a copy…");
    expect(a.log).toEqual(["copy 2"]);
  });

  it("a tab that can save is offered Save as before", async () => {
    const t = { id: 1, dirty: true, shown: true };
    const a = app([t], "Save");
    expect(await settleTab(t, a.deps)).toBe(true);
    expect(a.asked).toEqual([["Save", "Don't save", "Cancel"]]);
    expect(a.log).toEqual(["save 1"]);
  });
});

describe("settleAll (review 135)", () => {
  it("one tab that can't save: Save a copy in place of Save", async () => {
    const t = { id: 1, dirty: true, shown: false };
    const a = app([t], "Save a copy…");
    expect(await settleAll([t], a.deps)).toBe(true);
    expect(a.asked).toEqual([["Save a copy…", "Don't save", "Cancel"]]);
    expect(a.log).toEqual(["copy 1"]);
  });

  it("Save all saves those that can, and copies the one that can't, never saving it", async () => {
    const tabs = [
      { id: 1, dirty: true, shown: true },
      { id: 2, dirty: true, shown: false },
      { id: 3, dirty: false, shown: true },
      { id: 4, dirty: true, shown: true },
    ];
    const a = app(tabs, "Save all");
    expect(await settleAll(tabs, a.deps)).toBe(true);
    expect(a.asked).toEqual([["Save all", "Don't save", "Cancel"]]);
    expect(a.log).toEqual(["save 1", "copy 2", "save 4"]);
  });

  it("stops, and Vellum stays open, when a copy isn't written", async () => {
    const tabs = [
      { id: 1, dirty: true, shown: false },
      { id: 2, dirty: true, shown: true },
    ];
    const a = app(tabs, "Save all", false);
    expect(await settleAll(tabs, a.deps)).toBe(false);
    expect(a.log).toEqual(["copy 1"]);
  });

  it("Don't save forgets every record; Cancel keeps everything", async () => {
    const tabs = [
      { id: 1, dirty: true, shown: false },
      { id: 2, dirty: true, shown: true },
    ];
    const a = app(tabs, "Don't save");
    expect(await settleAll(tabs, a.deps)).toBe(true);
    expect(a.log).toEqual(["discard 1", "discard 2"]);
    const b = app(tabs, "Cancel");
    expect(await settleAll(tabs, b.deps)).toBe(false);
    expect(b.log).toEqual([]);
  });

  it("nothing unsaved: no question", async () => {
    const a = app([{ id: 1, dirty: false, shown: false }], "Cancel");
    expect(await settleAll([{ id: 1, dirty: false, shown: false }], a.deps)).toBe(true);
    expect(a.asked).toEqual([]);
  });
});
