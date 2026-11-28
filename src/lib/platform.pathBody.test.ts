// The path of a binary write travels in the body, not a header (docs/review-full.md, 17).

import { describe, expect, it, vi } from "vitest";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn(), save: vi.fn() }));
vi.mock("@tauri-apps/api/event", () => ({ listen: vi.fn() }));

const { pathBody } = await import("./platform");

describe("pathBody (review 17)", () => {
  it("carries a path with an en dash and an accented folder, then the bytes", () => {
    const path = "C:\\Users\\Zo\u00eb\\Jobs\\Site plan \u2013 Rev C p1.png";
    const body = pathBody(path, new Uint8Array([1, 2, 3]));
    const n = new DataView(body.buffer).getUint32(0, true);
    expect(new TextDecoder().decode(body.subarray(4, 4 + n))).toBe(path);
    expect([...body.subarray(4 + n)]).toEqual([1, 2, 3]);
    expect(n).toBe(new TextEncoder().encode(path).length);
  });
});
