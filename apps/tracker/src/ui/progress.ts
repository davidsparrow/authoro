// SPDX-License-Identifier: Apache-2.0

/** The coffee strip's phases, in order: from planting the tree to the first sip. */
export const COFFEE_PHASES = ["Plant", "Harvest", "Dry", "Ship", "Roast", "Grind", "Pour", "Sip"] as const;

/**
 * Which coffee phase a question shows. The phases are spread over `planned`,
 * the longest path the interview can take, so a question that appears
 * mid-way (co-writers' shares) never moves the strip backwards. The last
 * question always shows the sip; `saving` lights every phase.
 */
export function coffeePhase(index: number, planned: number, last: boolean, saving = false): number {
  const count = COFFEE_PHASES.length;
  if (saving) return count;
  if (last) return count - 1;
  const spread = Math.floor((index * (count - 1)) / Math.max(1, planned - 1));
  return Math.max(0, Math.min(count - 2, spread));
}
