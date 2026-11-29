import { describe, expect, it } from "vitest";
import { computeFlyoutPosition } from "./ContextMenu";

describe("ContextMenu computeFlyoutPosition", () => {
  const viewport = { width: 1280, height: 800 };

  it("opens to the right when space allows", () => {
    const pos = computeFlyoutPosition(
      { left: 200, right: 440, top: 180, bottom: 210 },
      { width: 220, height: 180 },
      viewport,
    );
    expect(pos.side).toBe("right");
    expect(pos.left).toBe(443);
    expect(pos.top).toBe(175);
  });

  it("flips cleanly to the left when trigger is near the right viewport edge", () => {
    const pos = computeFlyoutPosition(
      { left: 1020, right: 1260, top: 200, bottom: 230 },
      { width: 240, height: 160 },
      viewport,
    );
    expect(pos.side).toBe("left");
    expect(pos.left).toBe(777);
    expect(pos.top).toBe(195);
  });

  it("clamps vertically when flyout would overflow the bottom viewport edge", () => {
    const pos = computeFlyoutPosition(
      { left: 300, right: 540, top: 680, bottom: 710 },
      { width: 210, height: 260 },
      viewport,
    );
    expect(pos.side).toBe("right");
    expect(pos.top).toBe(800 - 260 - 8);
  });

  it("falls back below trigger on ultra-narrow viewports where neither side fits", () => {
    const narrow = { width: 320, height: 640 };
    const pos = computeFlyoutPosition(
      { left: 40, right: 280, top: 140, bottom: 170 },
      { width: 220, height: 140 },
      narrow,
    );
    expect(pos.side).toBe("below");
    expect(pos.top).toBe(172);
    expect(pos.left).toBeGreaterThanOrEqual(8);
    expect(pos.left + 220).toBeLessThanOrEqual(narrow.width - 8);
  });
});
