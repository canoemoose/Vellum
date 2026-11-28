// Ctrl+S pressed twice is one save, not two (the roadmap's 0.2.1 list).

import { describe, expect, it } from "vitest";
import { single } from "./limiter";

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
