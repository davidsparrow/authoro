// SPDX-License-Identifier: Apache-2.0
/**
 * Share maths. Shares are whole hundredths of a percent (10000 = 100.00%), so
 * totals are exact integers and never drift through floating point.
 *
 * Composition and master shares are independent columns. A column is complete
 * when its shares total exactly 100.00. Zero is a valid share. A job title
 * never sets a percentage: nothing here looks at roles.
 */

export const FULL = 10_000;

export type ShareColumn = "compositionShare" | "masterShare";

export const SHARE_COLUMNS: Record<ShareColumn, string> = {
  compositionShare: "Composition",
  masterShare: "Master",
};

/** `3334` → `"33.34"`; null → `""`. */
export function formatShare(share: number | null | undefined): string {
  if (share == null) return "";
  const whole = Math.floor(share / 100);
  const cents = share % 100;
  return `${whole}.${cents.toString().padStart(2, "0")}`;
}

/**
 * Parses what a person typed into a share field. Accepts `33`, `33.3`,
 * `33.34`, `33,34` and a trailing `%`. Returns null for an empty field and
 * undefined for anything that isn't a share between 0 and 100 with at most
 * two decimals.
 */
export function parseShare(input: string): number | null | undefined {
  const trimmed = input.trim().replace(/%$/, "").trim().replace(",", ".");
  if (trimmed === "") return null;
  const match = /^(\d{1,3})(?:\.(\d{0,2}))?$/.exec(trimmed);
  if (!match) return undefined;
  const whole = Number(match[1]);
  const cents = Number((match[2] ?? "").padEnd(2, "0"));
  const value = whole * 100 + cents;
  return value > FULL ? undefined : value;
}

/**
 * Splits 100.00 equally between `count` people. Leftover hundredths go to the
 * first people listed, one each: three people get 33.34, 33.33 and 33.33.
 */
export function splitEqually(count: number): number[] {
  if (!Number.isInteger(count) || count <= 0) return [];
  const base = Math.floor(FULL / count);
  const remainder = FULL - base * count;
  return Array.from({ length: count }, (_, index) => base + (index < remainder ? 1 : 0));
}

export interface ColumnStatus {
  total: number;
  /** Shares total exactly 100.00. */
  complete: boolean;
  /** At least one share is blank. */
  hasBlanks: boolean;
  /** Nobody has a share yet. */
  empty: boolean;
}

export function columnStatus(shares: (number | null)[]): ColumnStatus {
  const filled = shares.filter((share): share is number => share != null);
  const total = filled.reduce((sum, share) => sum + share, 0);
  return {
    total,
    complete: shares.length > 0 && filled.length === shares.length && total === FULL,
    hasBlanks: filled.length < shares.length,
    empty: filled.length === 0,
  };
}

/** Plain-English status for a column, e.g. "Totals 100.00" or "Totals 90.00 · 10.00 unassigned". */
export function describeColumn(status: ColumnStatus): string {
  if (status.empty) return "No shares entered yet";
  if (status.complete) return "Totals 100.00";
  const parts = [`Totals ${formatShare(status.total)}`];
  if (status.total < FULL) parts.push(`${formatShare(FULL - status.total)} unassigned`);
  if (status.total > FULL) parts.push(`${formatShare(status.total - FULL)} over`);
  if (status.hasBlanks) parts.push("some shares blank");
  return parts.join(" · ");
}
