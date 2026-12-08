import { describe, expect, it } from "vitest";
import { type Rgb, contrastOnWhite, DEFAULT_INK, INKS, importToSave, parseHex, recolour, toHex, tooLight } from "./ink";

describe("hex colours", () => {
  it("parses and writes #rrggbb and #rgb", () => {
    expect(parseHex("#1c3a94")).toEqual([0x1c, 0x3a, 0x94]);
    expect(parseHex("#FFF")).toEqual([255, 255, 255]);
    expect(parseHex(" #000000 ")).toEqual([0, 0, 0]);
    for (const bad of ["", "red", "#12", "#12345g", "123456"]) expect(parseHex(bad), bad).toBeNull();
    expect(toHex([28, 58, 148])).toBe("#1c3a94");
    expect(toHex([300, -4, 7.6])).toBe("#ff0008");
  });
});

describe("recolour", () => {
  it("sets every pixel's colour and keeps its alpha", () => {
    const px = new Uint8ClampedArray([10, 20, 30, 0, 40, 50, 60, 128, 1, 2, 3, 255]);
    recolour(px, [200, 100, 50]);
    expect([...px]).toEqual([200, 100, 50, 0, 200, 100, 50, 128, 200, 100, 50, 255]);
  });
});

describe("contrast on white (APCA)", () => {
  it("rates black near the top and white at nothing", () => {
    expect(contrastOnWhite([0, 0, 0])).toBeGreaterThan(105);
    expect(contrastOnWhite([255, 255, 255])).toBe(0);
  });

  it("passes the ready-made inks and dark colours, flags pale ones", () => {
    for (const ink of INKS) expect(tooLight(parseHex(ink.hex)!), ink.id).toBe(false);
    expect(tooLight(parseHex(DEFAULT_INK)!)).toBe(false);
    expect(tooLight([0x88, 0x88, 0x88])).toBe(false); // mid grey reads fine
    expect(tooLight([0xb0, 0x20, 0x20])).toBe(false); // a red pen
    expect(tooLight([0xff, 0xd7, 0x00])).toBe(true); // yellow
    expect(tooLight([0x87, 0xce, 0xeb])).toBe(true); // sky blue
    expect(tooLight([0xdd, 0xdd, 0xdd])).toBe(true); // pale grey
  });
});

// docs/review-full.md, 84
describe("an imported signature as saved", () => {
  const original = Uint8Array.of(1);
  const black = Uint8Array.of(2);
  const blue = Uint8Array.of(3);
  const recolourTo = (hex: string) => async (_png: Uint8Array, rgb: Rgb) => (toHex(rgb) === hex ? (hex === "#1c3a94" ? blue : black) : Uint8Array.of(9));

  it("is in the ink chosen, not the one still shown while the new recolour is made", async () => {
    // Black was shown; Blue was chosen and Save pressed before its recolour came back.
    const shown = { png: black, from: original, ink: "#000000" };
    expect(await importToSave(original, "#1c3a94", shown, recolourTo("#1c3a94"))).toBe(blue);
  });

  it("uses the recolour shown when it's the ink chosen's", async () => {
    let made = 0;
    const shown = { png: blue, from: original, ink: "#1c3a94" };
    expect(await importToSave(original, "#1c3a94", shown, async () => (made++, Uint8Array.of(9)))).toBe(blue);
    expect(made).toBe(0);
  });

  it("is the import itself in its own colour", async () => {
    expect(await importToSave(original, null, { png: black, from: original, ink: "#000000" }, async () => Uint8Array.of(9))).toBe(original);
  });

  it("isn't a recolour of an earlier import", async () => {
    const shown = { png: Uint8Array.of(7), from: Uint8Array.of(6), ink: "#1c3a94" };
    expect(await importToSave(original, "#1c3a94", shown, recolourTo("#1c3a94"))).toBe(blue);
  });
});
