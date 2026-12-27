// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from "vitest";
import { COFFEE_PHASES, coffeePhase } from "../src/ui/progress";

const SIP = COFFEE_PHASES.length - 1;

describe("coffee phases", () => {
  it("start at planting and end with the sip", () => {
    for (let planned = 2; planned <= 14; planned++) {
      expect(coffeePhase(0, planned, false)).toBe(0);
      expect(coffeePhase(planned - 1, planned, true)).toBe(SIP);
    }
  });

  it("never go backwards, and keep the sip for the last question", () => {
    for (let planned = 2; planned <= 14; planned++) {
      let previous = 0;
      for (let index = 0; index < planned - 1; index++) {
        const phase = coffeePhase(index, planned, false);
        expect(phase).toBeGreaterThanOrEqual(previous);
        expect(phase).toBeLessThan(SIP);
        previous = phase;
      }
    }
  });

  it("show the sip on the last question even when a question was skipped", () => {
    // A songwriter working alone skips the shares question: nine questions, ten planned.
    expect(coffeePhase(8, 10, true)).toBe(SIP);
  });

  it("light every phase while the song is saved", () => {
    expect(coffeePhase(8, 10, true, true)).toBe(COFFEE_PHASES.length);
  });
});
