// Ctrl+S pressed twice is one save, not two (the roadmap's 0.2.1 list).

import { describe, expect, it } from "vitest";
import { inTurn, single } from "./limiter";

describe("single", () => {
  it("gives a second call while the first runs the first one's result", async () => {
    let runs = 0;
    let finish: (v: boolean) => void = () => {};
    const save = single(() => {
      runs++;
      return new Promise<boolean>((r) => (finish = r));
    });
    const a = save();
    const b = save();
    expect(b).toBe(a);
    await Promise.resolve();
    expect(runs).toBe(1);
    finish(true);
    expect(await a).toBe(true);
    expect(await b).toBe(true);
  });

  it("starts afresh once the first has finished, even if it failed", async () => {
    let runs = 0;
    const save = single(async () => {
      runs++;
      if (runs === 1) throw new Error("disk full");
      return runs;
    });
    await expect(save()).rejects.toThrow("disk full");
    expect(await save()).toBe(2);
    expect(await save()).toBe(3);
  });
});

describe("questions in turn (docs/review-full.md, 133)", () => {
  /** A question: shown when its `f` runs, answered by calling `answer`. */
  function question(shown: string[], name: string) {
    let answer!: (v: string) => void;
    const f = () => {
      shown.push(name);
      return new Promise<string>((r) => (answer = r));
    };
    return { f, answer: (v: string) => answer(v) };
  }

  it("shows the first at once, and the second only once the first is answered", async () => {
    const turn = inTurn();
    const shown: string[] = [];
    const a = question(shown, "first");
    const b = question(shown, "second");
    const pa = turn(a.f);
    expect(shown).toEqual(["first"]); // synchronously, as a lone question always was
    const pb = turn(b.f);
    await Promise.resolve();
    expect(shown).toEqual(["first"]);
    a.answer("Restore");
    expect(await pa).toBe("Restore");
    await new Promise((r) => setTimeout(r, 0));
    expect(shown).toEqual(["first", "second"]);
    b.answer("Discard");
    expect(await pb).toBe("Discard");
  });

  it("goes on after a question that failed, and is at once again when idle", async () => {
    const turn = inTurn();
    await expect(turn(() => Promise.reject(new Error("x")))).rejects.toThrow("x");
    const shown: string[] = [];
    await new Promise((r) => setTimeout(r, 0));
    const c = question(shown, "third");
    const pc = turn(c.f);
    expect(shown).toEqual(["third"]);
    c.answer("ok");
    expect(await pc).toBe("ok");
  });
});
