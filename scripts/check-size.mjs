#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
//
// Fails when the single-file Works Tracker grows past 1 MB, and warns past the
// 600 KB budget. Usage: node scripts/check-size.mjs <file>

import { statSync } from "node:fs";

const BUDGET = 600 * 1024;
const LIMIT = 1024 * 1024;

const file = process.argv[2];
if (!file) {
  console.error("Usage: node scripts/check-size.mjs <file>");
  process.exit(2);
}

const bytes = statSync(file).size;
const kb = (bytes / 1024).toFixed(1);

if (bytes > LIMIT) {
  console.error(`check-size: ${file} is ${kb} KB, over the 1024 KB limit.`);
  process.exit(1);
}
if (bytes > BUDGET) {
  console.warn(`check-size: ${file} is ${kb} KB, over the 600 KB budget (limit 1024 KB).`);
} else {
  console.log(`check-size: ${file} is ${kb} KB (budget 600 KB).`);
}
