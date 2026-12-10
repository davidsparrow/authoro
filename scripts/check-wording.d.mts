// SPDX-License-Identifier: Apache-2.0
export interface WordingProblem {
  index: number;
  word: string;
  why: string;
  length: number;
}

export function findProblems(text: string, aiPhrases: string[]): WordingProblem[];
