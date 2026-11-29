import { describe, expect, it } from "vitest";
import {
  coalesceToastList,
  computeFallbackMapAnchor,
  computeToastDurationMs,
  type ToastItem,
} from "@/ui/common/toastUtils";

function makeToast(
  id: string,
  message: string,
  tone: ToastItem["tone"] = "info",
  ts = 1000,
): ToastItem {
  return {
    id,
    message,
    tone,
    durationMs: computeToastDurationMs(message, tone),
    createdAt: ts,
    updatedAt: ts,
  };
}

describe("toastUtils", () => {
  it("gives warnings, long messages, and undo reminders extended readable durations", () => {
    expect(computeToastDurationMs("Undid last action", "info")).toBe(3800);
    expect(computeToastDurationMs("Moved prop to Props 2", "success")).toBe(3800);
    expect(
      computeToastDurationMs(
        'Deleted layer "Paths & Lines 4" · Ctrl+Z to undo',
        "info",
      ),
    ).toBe(4600);
    expect(
      computeToastDurationMs(
        "This is a longer instructional studio message explaining what changed",
        "success",
      ),
    ).toBe(4600);
    expect(computeToastDurationMs("Clipboard is empty", "warning")).toBe(4800);
  });

  it("coalesces rapid identical toasts instead of stacking duplicates", () => {
    const first = makeToast("t1", "Nothing to undo", "info", 1000);
    const second = makeToast("t2", "Undid last action", "info", 1200);
    const repeat = makeToast("t3", "Nothing to undo", "info", 1500);

    const list1 = coalesceToastList([], first);
    const list2 = coalesceToastList(list1, second);
    const list3 = coalesceToastList(list2, repeat);

    expect(list3).toHaveLength(2);
    expect(list3[0].id).toBe("t2");
    expect(list3[1].id).toBe("t1");
    expect(list3[1].count).toBe(2);
    expect(list3[1].updatedAt).toBe(1500);
  });

  it("caps visible toasts to MAX_VISIBLE_TOASTS dropping the oldest", () => {
    let list: ToastItem[] = [];
    for (let i = 1; i <= 6; i++) {
      list = coalesceToastList(list, makeToast(`t${i}`, `Msg ${i}`, "info", i * 100));
    }
    expect(list.map((t) => t.message)).toEqual(["Msg 3", "Msg 4", "Msg 5", "Msg 6"]);
  });

  it("computes bottom-right map-area anchor metrics above open and collapsed Asset Vault", () => {
    // Vault open (244px) + status bar (24px) -> mapRect bottom = 632 on 900px viewport
    const openMetrics = computeFallbackMapAnchor(
      { top: 44, left: 48, right: 1140, bottom: 632, width: 1092, height: 588 },
      { width: 1440, height: 900 },
      48,
      16,
    );
    expect(openMetrics.bottomOffsetPx).toBe(316); // (900 - 632) + 48
    expect(openMetrics.rightOffsetPx).toBe(316); // (1440 - 1140) + 16
    expect(openMetrics.maxWidthPx).toBe(440);

    // Vault collapsed (36px) + status bar (24px) -> mapRect bottom = 840
    const collapsedMetrics = computeFallbackMapAnchor(
      { top: 44, left: 48, right: 1140, bottom: 840, width: 1092, height: 796 },
      { width: 1440, height: 900 },
      48,
      16,
    );
    expect(collapsedMetrics.bottomOffsetPx).toBe(108); // (900 - 840) + 48
    expect(collapsedMetrics.rightOffsetPx).toBe(316);
  });

  it("clamps safely inside narrow 320x256 viewports and very short map areas", () => {
    const narrow = computeFallbackMapAnchor(
      { top: 44, left: 0, right: 320, bottom: 220, width: 320, height: 176 },
      { width: 320, height: 256 },
      16,
      16,
    );
    expect(narrow.maxWidthPx).toBe(288);
    expect(narrow.rightOffsetPx).toBe(16);
    expect(narrow.bottomOffsetPx).toBeGreaterThanOrEqual(16);
    expect(narrow.bottomOffsetPx).toBeLessThanOrEqual(256 - 44 - 96);
  });
});
