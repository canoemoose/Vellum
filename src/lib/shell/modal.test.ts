import { describe, expect, it } from "vitest";
import { type OpenDialogs, dialogOpen } from "./modal";

const none: OpenDialogs = { question: false, dialog: false, password: false, signatures: false, stamps: false, calibrating: false };

describe("dialogOpen", () => {
  it("nothing up: the keyboard is the drawing's", () => {
    expect(dialogOpen(none)).toBe(false);
  });
  it("every dialog counts, not only questions and the shell's own (docs/review-full.md, 59)", () => {
    for (const k of Object.keys(none) as (keyof OpenDialogs)[]) {
      expect(dialogOpen({ ...none, [k]: true }), k).toBe(true);
    }
  });
});
