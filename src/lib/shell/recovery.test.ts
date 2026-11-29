import { afterEach, describe, expect, it, vi } from "vitest";
import { KeyedDelay, RecoveryRecords, forChangedFile, recoveryOffer, restoreTarget, restoredMarkups } from "./recovery";

function setup() {
  const log: string[] = [];
  const r = new RecoveryRecords({ write: (k) => void log.push(`write ${k}`), remove: (k) => void log.push(`delete ${k}`) });
  return { r, log };
}

describe("crash recovery records (review 0.2.0, 2)", () => {
  it("leaves a crash's record alone while the reopened tab is clean", () => {
    const { r, log } = setup();
    // Opening the file attaches its tab, which counts as a change: the tab is clean.
    r.keep("m-a", false, () => "{}");
    r.keep("m-a", false, () => "{}");
    expect(log).toEqual([]);
  });

  it("writes unsaved markups, and deletes its own record once they're undone", () => {
    const { r, log } = setup();
    r.keep("m-a", true, () => "{}");
    expect(r.wrote("m-a")).toBe(true);
    r.keep("m-a", false, () => "{}");
    expect(log).toEqual(["write m-a", "delete m-a"]);
    // Once gone it isn't deleted again (a later record from a crash elsewhere is left alone).
    r.keep("m-a", false, () => "{}");
    expect(log).toEqual(["write m-a", "delete m-a"]);
  });

  it("deletes any record when told to (Discard, Don't save, saved)", () => {
    const { r, log } = setup();
    r.drop("m-b");
    r.keep("m-c", true, () => "{}");
    r.drop("m-c");
    r.keep("m-c", false, () => "{}");
    expect(log).toEqual(["delete m-b", "write m-c", "delete m-c"]);
  });

  it("restores into the tab even when it's no longer on the canvas, or keeps the record", () => {
    expect(restoreTarget({ exists: true, active: true, docOpen: true, read: true })).toBe("here");
    expect(restoreTarget({ exists: true, active: true, docOpen: true, read: false })).toBe("here");
    expect(restoreTarget({ exists: true, active: false, docOpen: true, read: true })).toBe("background");
    expect(restoreTarget({ exists: true, active: false, docOpen: true, read: false })).toBe("keep");
    expect(restoreTarget({ exists: false, active: false, docOpen: false, read: true })).toBe("keep");
  });
});

describe("restoring a record (review 0.2.0, 8)", () => {
  const m = (id: string) => ({ id });
  it("keeps the file's annotations a record made before they were read never knew of", () => {
    const rec = { markups: [m("mine")], saved: [] };
    expect(restoredMarkups(rec, [m("file-p0-a0"), m("theirs")]).map((x) => x.id)).toEqual(["mine", "file-p0-a0", "theirs"]);
  });
  it("leaves deleted what was deleted before the crash, and changed what was changed", () => {
    const changed = { id: "theirs", moved: true };
    const rec = { markups: [m("mine"), changed], saved: ["gone", "theirs"] };
    const out = restoredMarkups(rec, [m("gone"), { id: "theirs", moved: false }]);
    expect(out).toEqual([m("mine"), changed]);
    expect(out).toBe(rec.markups);
  });
});

describe("offering a crash's record back (docs/review-full.md, 131)", () => {
  const stamp = { size: 1000, mtimeMs: 5 };
  const rec = (s: { size: number; mtimeMs: number } | null) => ({ stamp: s, markups: [], saved: [] });

  it("offers it plainly when the file is as it was", () => {
    expect(recoveryOffer(rec(stamp), { ...stamp })).toEqual({ offer: true, warning: null });
  });

  it("offers it with a warning when the file has changed since", () => {
    const changed = recoveryOffer(rec(stamp), { size: 1200, mtimeMs: 5 });
    expect(changed.offer).toBe(true);
    expect(changed.offer && changed.warning).toMatch(/changed since/);
    const touched = recoveryOffer(rec(stamp), { size: 1000, mtimeMs: 9 });
    expect(touched.offer && touched.warning).toMatch(/changed since/);
  });

  it("offers it with a warning when either stamp couldn't be read", () => {
    const now = recoveryOffer(rec(stamp), null);
    expect(now.offer && now.warning).toMatch(/couldn't tell/);
    const then = recoveryOffer(rec(null), stamp);
    expect(then.offer && then.warning).toMatch(/couldn't tell/);
  });

  it("drops only a record with nothing in it to offer", () => {
    expect(recoveryOffer(null, stamp)).toEqual({ offer: false });
    expect(recoveryOffer({ stamp } as never, stamp)).toEqual({ offer: false });
    expect(recoveryOffer({ stamp, markups: "x" }, stamp)).toEqual({ offer: false });
  });
});

describe("a recovery record per tab (docs/review-full.md, 132)", () => {
  afterEach(() => vi.useRealTimers());

  it("writes each tab changed, not only the one in front when the second is up", () => {
    vi.useFakeTimers();
    const ran: number[] = [];
    const d = new KeyedDelay<number>(1000, (id) => ran.push(id));
    d.schedule(1); // a change on tab 1
    vi.advanceTimersByTime(400);
    d.schedule(2); // then, before the second is up, one on tab 2 (switched to it)
    vi.advanceTimersByTime(600);
    expect(ran).toEqual([1]);
    vi.advanceTimersByTime(400);
    expect(ran).toEqual([1, 2]);
  });

  it("waits a second after a tab's last change", () => {
    vi.useFakeTimers();
    const ran: number[] = [];
    const d = new KeyedDelay<number>(1000, (id) => ran.push(id));
    d.schedule(1);
    vi.advanceTimersByTime(800);
    d.schedule(1);
    vi.advanceTimersByTime(800);
    expect(ran).toEqual([]);
    expect(d.pending(1)).toBe(true);
    vi.advanceTimersByTime(200);
    expect(ran).toEqual([1]);
    expect(d.pending(1)).toBe(false);
  });
});

describe("restoring into a file that has changed (docs/review-full.md, 131, closing review)", () => {
  it("leaves out the file's annotations known only by their place, keeping named ones and the user's own", () => {
    const rec = {
      markups: [{ id: "file-p0-a5" }, { id: "file-p0-a6-2" }, { id: "AcroNote-17" }, { id: "v-1234" }],
      saved: ["file-p0-a5", "file-p0-a7", "file-p0-a6-2", "AcroNote-17"],
    };
    // An edit of a5 would land on whatever is at position 5 now, and a7's delete would delete
    // another annotation: both left as the file has them.
    expect(forChangedFile(rec)).toEqual({ markups: [{ id: "AcroNote-17" }, { id: "v-1234" }], saved: ["AcroNote-17"] });
  });

  it("says so in the warning", () => {
    const o = recoveryOffer({ stamp: { size: 1, mtimeMs: 1 }, markups: [] }, { size: 2, mtimeMs: 1 });
    expect(o.offer && o.warning).toMatch(/found by name/);
  });
});
