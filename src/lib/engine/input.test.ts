import { describe, expect, it } from "vitest";
import { pressIsDrawing } from "./input";

describe("which presses are the drawing's (0.2.1 scope, M2)", () => {
  it("takes presses on the stage and its canvases", () => {
    expect(pressIsDrawing({ onStage: true, onCanvas: false, inOwnPointer: false })).toBe(true);
    expect(pressIsDrawing({ onStage: false, onCanvas: true, inOwnPointer: false })).toBe(true);
  });

  it("leaves what floats over it (the properties strip, a text box) alone", () => {
    expect(pressIsDrawing({ onStage: false, onCanvas: false, inOwnPointer: false })).toBe(false);
  });

  it("leaves the mini map's canvas alone, though it is a canvas", () => {
    expect(pressIsDrawing({ onStage: false, onCanvas: true, inOwnPointer: true })).toBe(false);
  });
});
