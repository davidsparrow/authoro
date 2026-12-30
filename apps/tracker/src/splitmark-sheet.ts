// SPDX-License-Identifier: Apache-2.0
/** The SplitMark sheet in an Authoro Kit: the mark, what each strip says, and how to read it, in one SVG. */
import { AI_LEVELS } from "@authoro/core";
import { escapeXml, PART_IDS, splitMarkSvg, type SplitMark } from "@authoro/splitmark";
import { sealSvg } from "./brand";
import { PART_LABELS, RIGHTS, RIGHTS_COLUMNS } from "./model/splitmark";

const INK = "#1d1b1c";
const PAPER = "#ffffff";

export interface SplitMarkSheet {
  title: string;
  subtitle: string;
  preparedBy: string;
  date: string;
  mark: SplitMark;
  /** Answers from before SplitMark that no level has replaced, a line each. */
  earlier: string[];
}

const KEY = [
  "A solid strip is the artist. Fine lines are AI, to the level the artist picked from a list of seven.",
  "A dotted outline isn't stated.",
  "Song and Recording: one block for each person, sized by share.",
  "A tick means the artist says everyone who needs to agree has agreed.",
];

export function splitMarkSheetSvg(sheet: SplitMarkSheet): string {
  const e = escapeXml;
  const rows = [
    ...PART_IDS.map((part) => {
      const level = sheet.mark.parts[part];
      return [PART_LABELS[part], level ? AI_LEVELS[level].declaration : "Not declared"] as const;
    }),
    ...RIGHTS_COLUMNS.map((column) => {
      const { label, strip } = RIGHTS[column];
      const rights = sheet.mark[strip];
      const people = rights?.shares.filter((share) => share > 0).length ?? 0;
      if (!rights || !people) return [label, "Shares not complete"] as const;
      return [
        label,
        `Shared by ${people} ${people === 1 ? "person" : "people"}. ${rights.agreed ? "Marked as agreed by everyone" : "Not marked as agreed yet"}`,
      ] as const;
    }),
  ];
  let y = 480;
  const line = (text: string, size = 13, fill = "#333") => {
    const drawn = `<text x="40" y="${y}" font-size="${size}" fill="${fill}">${e(text)}</text>`;
    y += 24;
    return drawn;
  };
  const heading = (text: string) => {
    y += 14;
    return line(text, 12, "#555");
  };
  const below = [
    ...(sheet.earlier.length
      ? [heading("ANSWERS FROM BEFORE THERE WERE LEVELS"), ...sheet.earlier.map((text) => line(text))]
      : []),
    heading("HOW TO READ IT"),
    ...KEY.map((text) => line(text)),
    line(`Everything here was supplied by ${sheet.preparedBy} on ${sheet.date}.`, 12, "#555"),
    line("Not a registration, not a contract, not legal advice.", 12, "#555"),
  ].join("");
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 820 ${y + 16}" width="820" height="${y + 16}" font-family="Lato, ui-sans-serif, system-ui, sans-serif" fill="${INK}">`,
    `<rect width="100%" height="100%" fill="${PAPER}"/>`,
    sealSvg(INK, 44, 40, 34),
    `<text x="96" y="56" font-size="13" letter-spacing="0.08em" fill="#555">PREPARED WITH AUTHORO</text>`,
    `<text x="96" y="80" font-size="22" font-family="Newsreader, Georgia, serif">${e(sheet.title)}</text>`,
    `<text x="40" y="114" font-size="13" fill="#555">${e(sheet.subtitle)}</text>`,
    splitMarkSvg(sheet.mark, { id: "splitmark", theme: "light", size: 300, x: 40, y: 146 }),
    ...rows.map(
      ([label, text], index) =>
        `<text x="372" y="${176 + index * 40}" font-size="15" font-weight="600">${e(label)}</text><text x="372" y="${194 + index * 40}" font-size="13" fill="#444">${e(text)}</text>`,
    ),
    below,
    `</svg>`,
  ].join("");
}
