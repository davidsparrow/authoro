// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from "vitest";
import {
  columnStatus,
  describeColumn,
  formatShare,
  FULL,
  parseShare,
  splitEqually,
} from "../src/model/shares";

describe("formatShare", () => {
  it("prints whole hundredths with two decimals", () => {
    expect(formatShare(10_000)).toBe("100.00");
    expect(formatShare(3334)).toBe("33.34");
    expect(formatShare(5)).toBe("0.05");
    expect(formatShare(0)).toBe("0.00");
    expect(formatShare(null)).toBe("");
  });
});

describe("parseShare", () => {
  it("accepts the ways people type a percentage", () => {
    expect(parseShare("33")).toBe(3300);
    expect(parseShare("33.3")).toBe(3330);
    expect(parseShare("33.34")).toBe(3334);
    expect(parseShare("33,34")).toBe(3334);
    expect(parseShare(" 50 % ")).toBe(5000);
    expect(parseShare("100")).toBe(FULL);
    expect(parseShare("0")).toBe(0);
    expect(parseShare("")).toBeNull();
  });

  it("rejects anything that isn't a share", () => {
    for (const bad of ["100.01", "101", "-1", "33.333", "abc", "1e2", "."])
      expect(parseShare(bad)).toBeUndefined();
  });

  it("round-trips with formatShare", () => {
    for (const value of [0, 1, 99, 3333, 3334, 5000, 9999, 10_000])
      expect(parseShare(formatShare(value))).toBe(value);
  });
});

describe("splitEqually", () => {
  it("gives leftover hundredths to the first people listed", () => {
    expect(splitEqually(3)).toEqual([3334, 3333, 3333]);
    expect(splitEqually(1)).toEqual([10_000]);
    expect(splitEqually(6)).toEqual([1667, 1667, 1667, 1667, 1666, 1666]);
  });

  it("always totals exactly 100.00", () => {
    for (let count = 1; count <= 50; count += 1) {
      const shares = splitEqually(count);
      expect(shares).toHaveLength(count);
      expect(shares.reduce((sum, share) => sum + share, 0)).toBe(FULL);
      expect(Math.max(...shares) - Math.min(...shares)).toBeLessThanOrEqual(1);
    }
  });

  it("returns nothing for nobody", () => {
    expect(splitEqually(0)).toEqual([]);
  });
});

describe("columnStatus", () => {
  it("is complete only at exactly 100.00 with no blanks", () => {
    expect(columnStatus([5000, 5000]).complete).toBe(true);
    expect(columnStatus([10_000, 0]).complete).toBe(true);
    expect(columnStatus([5000, 4999]).complete).toBe(false);
    expect(columnStatus([5000, 5001]).complete).toBe(false);
    expect(columnStatus([10_000, null]).complete).toBe(false);
    expect(columnStatus([]).complete).toBe(false);
  });

  it("describes what's missing", () => {
    expect(describeColumn(columnStatus([null, null]))).toBe("No shares entered yet");
    expect(describeColumn(columnStatus([5000, 5000]))).toBe("Totals 100.00");
    expect(describeColumn(columnStatus([5000, 4000]))).toBe("Totals 90.00 · 10.00 unassigned");
    expect(describeColumn(columnStatus([6000, 5000]))).toBe("Totals 110.00 · 10.00 over");
    expect(describeColumn(columnStatus([6000, null]))).toBe(
      "Totals 60.00 · 40.00 unassigned · some shares blank",
    );
  });
});
