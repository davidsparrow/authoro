// SPDX-License-Identifier: Apache-2.0
import { randomCrockford } from "@authoro/core";

/** A random local id, e.g. `S-7K3F92QM4TBX`. Prefixes make ids easy to tell apart in a backup. */
export function newId(prefix: "P" | "S" | "C" | "A" | "M" | "D"): string {
  return `${prefix}-${randomCrockford(12)}`;
}

export function now(): string {
  return new Date().toISOString();
}

export function today(): string {
  return new Date().toISOString().slice(0, 10);
}
