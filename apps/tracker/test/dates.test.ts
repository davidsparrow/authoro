// SPDX-License-Identifier: Apache-2.0
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { formatDate } from "../src/ui/download";

describe("formatDate", () => {
  // West of Greenwich, where reading "2026-11-12" as UTC midnight shows the 11th.
  const zone = process.env.TZ;
  beforeAll(() => {
    process.env.TZ = "America/Los_Angeles";
  });
  afterAll(() => {
    process.env.TZ = zone;
  });

  it("shows a calendar date as that day", () => {
    expect(formatDate("2026-11-12")).toBe(
      new Date(2026, 10, 12).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      }),
    );
    expect(formatDate("2026-11-12")).toMatch(/\b12\b/);
  });

  it("still reads full timestamps, and leaves anything else as it is", () => {
    expect(formatDate("2026-11-12T20:00:00.000Z")).toMatch(/\b12\b/);
    expect(formatDate("not a date")).toBe("not a date");
  });
});
