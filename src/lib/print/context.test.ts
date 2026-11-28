// Save as PDF never writes over a drawing open in a tab (docs/review-full.md, 9).

import { describe, expect, it } from "vitest";
import { isOpenPath } from "./context";

describe("isOpenPath (review 9)", () => {
  it("finds the path among the tabs, case and slashes aside", () => {
    const open = ["C:/Jobs/Site plan.pdf", "D:\\Other\\b.pdf"];
    expect(isOpenPath("c:\\jobs\\SITE PLAN.pdf", open)).toBe(true);
    expect(isOpenPath("D:/Other/b.pdf", open)).toBe(true);
    expect(isOpenPath("C:/Jobs/Site plan print.pdf", open)).toBe(false);
    expect(isOpenPath("C:/Jobs/Site plan.pdf", [])).toBe(false);
  });
});
