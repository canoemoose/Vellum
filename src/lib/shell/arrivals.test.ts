// Files arriving while something waits on the tab in front (docs/review-full.md, 2 to 5), and
// the save after "Unsaved markups" going to the tab that was asked about (2).

import { describe, expect, it } from "vitest";
import { Arrivals } from "./arrivals";
import { settleTab } from "./settle";

const tick = () => new Promise((r) => setTimeout(r, 0));

describe("Arrivals", () => {
  it("opens files at once when nothing is waiting, in order", async () => {
    const opened: string[] = [];
    const q = new Arrivals(() => false, async (p) => void opened.push(p));
    await q.push(["a.pdf", "b.pdf"]);
    expect(opened).toEqual(["a.pdf", "b.pdf"]);
  });

  it("holds them while anything waits, and releases them in order after", async () => {
    let busy = true;
    const opened: string[] = [];
    const q = new Arrivals(() => busy, async (p) => void opened.push(p));
    const done = q.push(["a.pdf"]);
    void q.push(["b.pdf", "c.pdf"]);
    await tick();
    expect(opened).toEqual([]);
    expect(q.held).toEqual(["a.pdf", "b.pdf", "c.pdf"]);
    busy = false;
    q.poke();
    await done;
    expect(opened).toEqual(["a.pdf", "b.pdf", "c.pdf"]);
  });

  it("a file that asks a question (a password) holds the files behind it until it's answered", async () => {
    let password = false;
    const opened: string[] = [];
    const q = new Arrivals(
      () => password,
      async (p) => {
        opened.push(p);
        if (p === "locked.pdf") password = true;
      },
    );
    void q.push(["locked.pdf", "plain.pdf"]);
    await tick();
    expect(opened).toEqual(["locked.pdf"]);
    expect(q.held).toEqual(["plain.pdf"]);
    // Poked while still asking: nothing moves.
    q.poke();
    await tick();
    expect(opened).toEqual(["locked.pdf"]);
    password = false;
    q.poke();
    await tick();
    expect(opened).toEqual(["locked.pdf", "plain.pdf"]);
  });

  it("goes on after a file fails to open", async () => {
    const opened: string[] = [];
    const q = new Arrivals(
      () => false,
      async (p) => {
        if (p === "bad.pdf") throw new Error("nope");
        opened.push(p);
      },
    );
    const err = console.error;
    console.error = () => {};
    await q.push(["bad.pdf", "good.pdf"]);
    console.error = err;
    expect(opened).toEqual(["good.pdf"]);
  });
});

describe("settleTab (review 2)", () => {
  type T = { id: number; dirty: boolean };

  it("saves the tab it asked about, not the one that came to the front meanwhile", async () => {
    let active = 1;
    const saved: number[] = [];
    const a: T = { id: 1, dirty: true };
    const ok = await settleTab(a, {
      dirty: (t) => t.dirty,
      canSave: () => true,
      saveCopy: async () => true,
      activeId: () => active,
      activate: async (id) => void (active = id),
      ask: async () => {
        active = 2; // a file arrived and became the front tab while the question was up
        return "Save";
      },
      saveActive: async () => {
        saved.push(active);
        return true;
      },
      discard: () => {},
    });
    expect(ok).toBe(true);
    expect(saved).toEqual([1]);
  });

  it("doesn't save, and doesn't close, when the tab can't be brought to the front", async () => {
    const saved: number[] = [];
    const ok = await settleTab({ id: 1, dirty: true }, {
      dirty: (t) => t.dirty,
      canSave: () => true,
      saveCopy: async () => true,
      activeId: () => 2,
      activate: async () => {},
      ask: async () => "Save",
      saveActive: async () => {
        saved.push(2);
        return true;
      },
      discard: () => {},
    });
    expect(ok).toBe(false);
    expect(saved).toEqual([]);
  });

  it("Don't save forgets the record and closes; Cancel keeps the tab", async () => {
    const discarded: number[] = [];
    const deps = (answer: string | null) => ({
      dirty: () => true,
      canSave: () => true,
      saveCopy: async () => true,
      activeId: () => 1,
      activate: async () => {},
      ask: async () => answer,
      saveActive: async () => true,
      discard: (t: { id: number }) => void discarded.push(t.id),
    });
    expect(await settleTab({ id: 1 }, deps("Don't save"))).toBe(true);
    expect(discarded).toEqual([1]);
    expect(await settleTab({ id: 1 }, deps("Cancel"))).toBe(false);
    expect(await settleTab({ id: 1 }, deps(null))).toBe(false);
  });
});
