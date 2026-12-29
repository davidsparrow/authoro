// SPDX-License-Identifier: Apache-2.0
/**
 * The SplitMark: seven strips that show what an artist declared about AI in
 * each part of a song, and how the song and the recording are shared.
 *
 * This is the one drawing of it. It follows the "Hallmark" design: one ink, a
 * solid strip for the artist, fine lines for AI, and a dotted outline for
 * anything not stated. AGENTS.md has the rule for what a strip may show.
 */

import { AI_LEVELS, type AiLevel } from "@authoro/core";
import { GLYPHS } from "./glyphs";

/** The five parts of a song, in the order of their strips. */
export const SPLITMARK_PARTS = {
  lyrics: "Lyrics",
  melody: "Melody",
  vocals: "Vocals",
  instruments: "Instruments",
  pro: "Production, mix and master",
} as const;
export type SplitMarkPart = keyof typeof SPLITMARK_PARTS;
export const PART_IDS = Object.keys(SPLITMARK_PARTS) as SplitMarkPart[];

/** Who shares the song or the recording. */
export interface SplitMarkShares {
  /** Each person's part of the whole, from 0 to 1, together 1. */
  shares: readonly number[];
  /** The artist says everyone who needs to agree has agreed. */
  agreed: boolean;
}

export interface SplitMark {
  /** The level the artist picked for each part. A part that's missing is not declared. */
  parts: Partial<Record<SplitMarkPart, AiLevel>>;
  /** Null when the shares aren't complete, or aren't shown. */
  song: SplitMarkShares | null;
  recording: SplitMarkShares | null;
}

/** How much of a strip is drawn in fine lines for each level. A drawing, never a figure to show. */
const FILL: Record<AiLevel, number> = {
  none: 0,
  "very-little": 0.1,
  little: 0.25,
  moderate: 0.5,
  heavy: 0.75,
  "very-heavy": 0.9,
  all: 1,
};

export type Drawing = "words" | "icons" | "initials" | "strips";

/** Each size is its own drawing. */
export function drawingFor(px: number): Drawing {
  return px >= 150 ? "words" : px >= 64 ? "icons" : px >= 36 ? "initials" : "strips";
}

interface Measures {
  /** From the mark's edge to the strips. */
  pad: number;
  /** A strip's height. */
  h: number;
  /** The plate's corner. */
  radius: number;
  gap: number;
  /** Where the strips start. */
  x: number;
  corner: number;
  frame: number;
  /** The plate showing outside the frame. */
  inset: number;
  /** The gap between the artist's part and the fine lines, and between people. */
  slit: number;
  peopleSlit: number;
  pitch: number;
  dot: number;
  /** Between the shares and the box. */
  beforeBox: number;
  tick: number;
  box: number;
}

const DRAWINGS: Record<Drawing, Measures> = {
  // prettier-ignore
  words: { pad: 24, h: 19, radius: 43, gap: 8, x: 84, corner: 4, frame: 3, inset: 4, slit: 2.5, peopleSlit: 2.5, pitch: 3.6, dot: 1.8, beforeBox: 24, tick: 3.2, box: 2.2 },
  // prettier-ignore
  icons: { pad: 20, h: 22, radius: 43, gap: 6, x: 54, corner: 5, frame: 3, inset: 4, slit: 2.5, peopleSlit: 2.5, pitch: 5, dot: 2.2, beforeBox: 7, tick: 3.2, box: 2.2 },
  // prettier-ignore
  initials: { pad: 20, h: 23, radius: 35, gap: 5, x: 52, corner: 4, frame: 5, inset: 3.5, slit: 4, peopleSlit: 5, pitch: 9, dot: 3.5, beforeBox: 8, tick: 4.6, box: 3.2 },
  // prettier-ignore
  strips: { pad: 20, h: 20, radius: 40, gap: 7, x: 20, corner: 5.5, frame: 7, inset: 4, slit: 5, peopleSlit: 6, pitch: 10, dot: 4, beforeBox: 8, tick: 0, box: 3.5 },
};

const LINE = (ink: string) =>
  `fill="none" stroke="${ink}" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2"`;
const ICONS = (ink: string) => [
  '<path d="M3.6 20.4 5 14.9 13.7 6.2l4.1 4.1L9.1 19zM15.2 4.7l1.3-1.3a1.7 1.7 0 0 1 2.4 0l1.7 1.7a1.7 1.7 0 0 1 0 2.4l-1.3 1.3z"/>',
  '<path d="M8.4 6.1a1.3 1.3 0 0 1 1-1.3l9.4-2.3A1.2 1.2 0 0 1 20.3 3.7V16a3.4 3.2 0 1 1-2.4-3.05V8L10.8 9.7v8.6A3.4 3.2 0 1 1 8.4 15.25z"/>',
  `<rect x="8.2" y="2" width="7.6" height="12.6" rx="3.8"/><path ${LINE(ink)} d="M4.9 11.2a7.1 7.1 0 0 0 14.2 0M12 18.4v3.2"/>`,
  '<path fill-rule="evenodd" d="M5 4.5h14a2.3 2.3 0 0 1 2.3 2.3v10.4a2.3 2.3 0 0 1-2.3 2.3H5a2.3 2.3 0 0 1-2.3-2.3V6.8A2.3 2.3 0 0 1 5 4.5zM7.3 4.5v8.3h3V4.5zM13.7 4.5v8.3h3V4.5z"/>',
  `<path ${LINE(ink)} d="M5 3v18M12 3v18M19 3v18"/><rect x="1.9" y="13" width="6.2" height="4.6" rx="1.4"/><rect x="8.9" y="5.5" width="6.2" height="4.6" rx="1.4"/><rect x="15.9" y="11" width="6.2" height="4.6" rx="1.4"/>`,
  `<circle ${LINE(ink)} cx="12" cy="12" r="9.3"/><path ${LINE(ink)} d="M15.3 14.6a4.2 4.2 0 1 1 0-5.2"/>`,
  `<circle ${LINE(ink)} cx="12" cy="12" r="9.3"/><path ${LINE(ink)} d="M9.8 17V7.3h2.9a2.9 2.9 0 0 1 0 5.8H9.8"/>`,
];
const LABELS = ["LYR", "MEL", "VOC", "INS", "PRO", "SNG", "REC"];
const INITIALS = ["L", "M", "V", "I", "P", "S", "R"];

const SEAL =
  "M653 491 752.2 286.5 851.4 491 948 690.2C888.8 707.7 833.3 730.3 781.6 756.1L752.2 695.5 676.6 851.1C828.2 754.2 1022.6 678 1254.2 686.7 1223 436 1009.2 241.9 750 241.9 469.4 241.9 241.9 469.4 241.9 750 241.9 877.2 288.6 993.5 365.9 1082.6ZM511.4 1198.7C582.5 1236.6 663.7 1258.1 750 1258.1 838.7 1258.1 922.1 1235.3 994.7 1195.3L856.2 909.8C909.9 876.3 963.3 849.9 1015.4 829.1L1136.9 1079.3C1212.4 990.6 1258.1 875.6 1258.1 750 1258.1 744.8 1258 739.6 1257.8 734.4 1042.5 759.3 753.2 863.6 511.4 1198.7Z";

const n = (value: number) => Number(value.toFixed(2));

/** Where each of the seven strips starts, from the top. */
export function stripTop(index: number, drawing: Drawing = "words"): number {
  const { pad, h, gap } = DRAWINGS[drawing];
  const between = 240 - 2 * pad - 7 * h - 5 * gap;
  return index < 5 ? pad + index * (h + gap) : pad + 5 * h + 4 * gap + between + (index - 5) * (h + gap);
}

/** The corner of the mark's rounded square, for the plate behind it. */
export function plateRadius(drawing: Drawing = "words"): number {
  return DRAWINGS[drawing].radius;
}

/** The width of each person's block. The smallest are drawn wider, so nobody disappears. */
export function blockWidths(shares: readonly number[], width: number, slit: number): number[] {
  const least = (slit + 1.5) / width;
  if (shares.length * least >= 1) return shares.map(() => width / shares.length);
  let widths = [...shares];
  // Widening one block narrows the others, which can push another below the least.
  for (let round = 0; round < shares.length; round += 1) {
    const small = widths.map((share) => share <= least);
    const rest = widths.reduce((sum, share, index) => (small[index] ? sum : sum + share), 0);
    const room = 1 - small.filter(Boolean).length * least;
    const next = widths.map((share, index) => (small[index] ? least : (share / rest) * room));
    const settled = next.every((share, index) => Math.abs(share - widths[index]!) < 1e-9);
    widths = next;
    if (settled) break;
  }
  return widths.map((share) => share * width);
}

export interface ContentOptions {
  /** Keeps this mark's clips and masks apart from another mark's on the same page. */
  id: string;
  drawing?: Drawing;
  /** Any colour. By default the page's own text colour. */
  ink?: string;
  /** False for the clear mark, which has no plate behind it. */
  plate?: boolean;
  /** How strongly the Authoro seal shows behind the strips. 0 leaves it out. */
  seal?: number;
}

/** One strip of declared AI involvement, or a dotted outline when there's no level. */
function partStrip(
  level: AiLevel | undefined,
  key: string,
  x: number,
  y: number,
  width: number,
  d: Pick<Measures, "h" | "corner" | "slit" | "pitch" | "dot">,
  ink: string,
  word: boolean,
): string {
  if (!level) return dotted(x, y, width, d, ink);
  const fill = FILL[level];
  const label = word && fill ? d.h * 1.05 : 0;
  const stop = x + width - label;
  const least = d.h * 0.6;
  // Where the AI part starts. The smallest slice is drawn wider, so it stays visible.
  const cut =
    fill === 0
      ? stop
      : fill === 1
        ? x
        : Math.min(stop - least, Math.max(x + least, x + (stop - x) * (1 - fill)));
  let inner = fill < 1 ? rect(x, y, cut - x - (fill ? d.slit : 0), d.h) : "";
  if (fill) {
    let lines = "";
    for (let q = cut + d.pitch * 0.2; q < stop - 0.2; q += d.pitch) {
      lines += `M${n(q + d.pitch * 0.2)} ${n(y)}v${d.h}`;
    }
    inner += `<path d="${lines}" stroke="${ink}" stroke-width="${n(d.pitch * 0.36)}"/>`;
  }
  return (
    clip(key, x, y, stop - x, d, inner) +
    (label ? glyphs("ai", x + width - d.h * 0.46, y + d.h / 2, d.h * 0.64, ink, "middle") : "")
  );
}

const rect = (x: number, y: number, width: number, h: number, extra = "") =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(Math.max(0, width))}" height="${h}"${extra ? ` ${extra}` : ""}/>`;

const clip = (
  key: string,
  x: number,
  y: number,
  width: number,
  d: Pick<Measures, "h" | "corner">,
  inner: string,
) =>
  `<clipPath id="${key}">${rect(x, y, width, d.h, `rx="${d.corner}"`)}</clipPath><g clip-path="url(#${key})">${inner}</g>`;

const dotted = (
  x: number,
  y: number,
  width: number,
  d: Pick<Measures, "h" | "corner" | "dot">,
  ink: string,
) =>
  `<rect x="${n(x + 0.9)}" y="${n(y + 0.9)}" width="${n(width - 1.8)}" height="${n(d.h - 1.8)}" rx="${d.corner}" fill="none" stroke="${ink}" stroke-width="${d.dot}" stroke-dasharray="${n(d.dot * 0.8)} ${n(d.dot * 2.7)}" stroke-linecap="round"/>`;

/** Words as outlines. A hairline in the same ink gives semibold letters the weight of the icons. */
function glyphs(
  value: string,
  x: number,
  cy: number,
  size: number,
  ink: string,
  anchor: "start" | "middle" = "start",
): string {
  const known = GLYPHS[value] ? [value] : [...value];
  const width = known.reduce((sum, glyph) => sum + (GLYPHS[glyph]?.[0] ?? 0), 0);
  const scale = size / 1000;
  let at = 0;
  const paths = known
    .map((glyph) => {
      const [advance, path] = GLYPHS[glyph] ?? [0, ""];
      const shifted = at ? `<path transform="translate(${at})" d="${path}"/>` : `<path d="${path}"/>`;
      at += advance;
      return shifted;
    })
    .join("");
  const left = anchor === "middle" ? x - (width * scale) / 2 : x;
  return `<g transform="translate(${n(left)} ${n(cy + size * 0.36)}) scale(${Number(scale.toFixed(5))})" stroke="${ink}" stroke-width="45">${paths}</g>`;
}

/** The mark's inner SVG, on a 240-unit square: everything but the plate. */
export function splitMarkContent(mark: SplitMark, options: ContentOptions): string {
  const { id, drawing = "words", ink = "currentColor", plate = true, seal = 0 } = options;
  const d = DRAWINGS[drawing];
  const end = 240 - d.pad;
  const pictures = drawing === "words" || drawing === "icons";
  const icons = ICONS(ink);

  let strips = "";
  for (let i = 0; i < 7; i += 1) {
    const y = stripTop(i, drawing);
    const cy = y + d.h / 2;
    if (pictures) {
      const size = drawing === "words" ? 18 : 23;
      const x = d.pad + (drawing === "words" ? 10 : 12) - size / 2;
      strips += `<g transform="translate(${n(x)} ${n(cy - size / 2)}) scale(${n(size / 24)})">${icons[i]}</g>`;
    }
    if (drawing === "words") strips += glyphs(LABELS[i]!, d.pad + 25, cy, 13, ink);
    if (drawing === "initials") strips += glyphs(INITIALS[i]!, 34, cy, 30, ink, "middle");

    if (i < 5) {
      strips += partStrip(mark.parts[PART_IDS[i]!], `${id}-s${i}`, d.x, y, end - d.x, d, ink, pictures);
      continue;
    }

    const rights = i === 5 ? mark.song : mark.recording;
    // Someone with a share of zero is on the record, but has no block to draw.
    const shares = rights?.shares.filter((share) => share > 0) ?? [];
    const box = end - d.h;
    const stop = box - d.beforeBox;
    if (shares.length === 0) strips += dotted(d.x, y, stop - d.x, d, ink);
    else {
      const slit = Math.min(d.peopleSlit, ((stop - d.x) / shares.length) * 0.4);
      let q: number = d.x;
      const inner = blockWidths(shares, stop - d.x, slit)
        .map((width, index) => {
          const last = index === shares.length - 1;
          const piece = rect(q, y, last ? stop - q : width - slit, d.h);
          q += width;
          return piece;
        })
        .join("");
      strips += clip(`${id}-s${i}`, d.x, y, stop - d.x, d, inner);
      if (drawing === "words") strips += glyphs(String(shares.length), box - 12, cy, 14, ink, "middle");
    }
    if (shares.length > 0 && rights?.agreed) {
      if (!d.tick) strips += rect(box, y, d.h, d.h, `rx="${d.corner}"`);
      else {
        const s = d.h * 0.62;
        const tick = `M${n(box + d.h / 2 - s * 0.5)} ${n(cy + s * 0.04)}l${n(s * 0.34)} ${n(s * 0.34)} ${n(s * 0.66)}-${n(s * 0.72)}`;
        strips += `<mask id="${id}-t${i}" maskUnits="userSpaceOnUse" x="0" y="0" width="240" height="240">${rect(box, y, d.h, d.h, `rx="${d.corner}" fill="#fff"`)}<path fill="none" stroke="#000" stroke-width="${d.tick}" stroke-linecap="round" stroke-linejoin="round" d="${tick}"/></mask>${rect(box, y, d.h, d.h, `mask="url(#${id}-t${i})"`)}`;
      }
    } else {
      strips += `<rect x="${n(box + 1.2)}" y="${n(y + 1.2)}" width="${n(d.h - 2.4)}" height="${n(d.h - 2.4)}" rx="${d.corner - 1}" fill="none" stroke="${ink}" stroke-width="${d.box}"/>`;
    }
  }

  // The seal is a faint watermark in the lower right, level with the middle of
  // the PRO strip, and shows lighter through the strips. Only the drawings with icons have it.
  let back = "";
  if (pictures && seal > 0) {
    const top = stripTop(4, drawing) + d.h / 2;
    const place = `translate(${n(top)} ${n(top)}) scale(.0776) translate(-241 -241)`;
    back = `<path transform="${place}" d="${SEAL}" opacity="${seal}"/>`;
    strips = `<mask id="${id}-w" maskUnits="userSpaceOnUse" x="0" y="0" width="240" height="240"><rect width="240" height="240" fill="#fff"/><path transform="${place}" d="${SEAL}" fill="#000" opacity="${seal}"/></mask><g mask="url(#${id}-w)">${strips}</g>`;
  }
  const edge = (plate ? d.inset : 0) + d.frame / 2;
  const frame = `<rect x="${edge}" y="${edge}" width="${240 - 2 * edge}" height="${240 - 2 * edge}" rx="${d.radius - edge}" fill="none" stroke="${ink}" stroke-width="${d.frame}"/>`;
  return `<g id="${id}" fill="${ink}">${back}${strips}</g>${frame}`;
}

export type Theme = "light" | "dark";
export const THEMES: Record<Theme, { ink: string; plate: string; seal: number }> = {
  light: { ink: "#121614", plate: "#fafaf7", seal: 0.09 },
  dark: { ink: "#f5f5f0", plate: "#101412", seal: 0.15 },
};

export function escapeXml(value: string): string {
  return value.replace(/[<>&"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

export interface PictureOptions {
  id: string;
  theme: Theme;
  drawing?: Drawing;
  /** False for the clear mark. */
  plate?: boolean;
  /** Width and height in pixels. */
  size?: number;
  /** Where to put it inside another SVG. */
  x?: number;
  y?: number;
  title?: string;
  description?: string;
}

/** A whole picture of the mark, which needs nothing from the page around it. */
export function splitMarkSvg(mark: SplitMark, options: PictureOptions): string {
  const { id, theme, plate = true, size = 240 } = options;
  const drawing = options.drawing ?? drawingFor(size);
  const { ink, plate: paper, seal } = THEMES[theme];
  const place = options.x === undefined ? "" : ` x="${options.x}" y="${options.y ?? 0}"`;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg"${place} viewBox="0 0 240 240" width="${size}" height="${size}" role="img">`,
    options.title ? `<title>${escapeXml(options.title)}</title>` : "",
    options.description ? `<desc>${escapeXml(options.description)}</desc>` : "",
    plate
      ? `<rect width="240" height="240" rx="${plateRadius(drawing)}" fill="${paper}" fill-opacity=".93"/>`
      : "",
    splitMarkContent(mark, { id, drawing, ink, plate, seal: size >= 100 ? seal : 0 }),
    `</svg>`,
  ].join("");
}

/** One strip on its own, 200 by 22 units, for a list of the levels to pick from. */
export function stripSample(level: AiLevel | undefined, id: string): string {
  const d = { h: 22, corner: 5, slit: 2.5, pitch: 3.8, dot: 1.8 };
  return partStrip(level, id, 0, 0, 200, d, "currentColor", false);
}

function describeShares(name: string, rights: SplitMarkShares | null): string {
  const people = rights?.shares.filter((share) => share > 0).length ?? 0;
  if (!rights || people === 0) return `${name}: no shares shown`;
  const agreed = rights.agreed
    ? "the artist says everyone who needs to agree has agreed"
    : "the artist hasn't said everyone agreed";
  return `${name}: shared by ${people} ${people === 1 ? "person" : "people"}, and ${agreed}`;
}

/** The mark in words, for a screen reader or a caption. Never a percentage. */
export function describeSplitMark(mark: SplitMark): string {
  return `${[
    ...PART_IDS.map((part) => {
      const level = mark.parts[part];
      return `${SPLITMARK_PARTS[part]}: ${level ? AI_LEVELS[level].declaration : "not declared"}`;
    }),
    describeShares("Song", mark.song),
    describeShares("Recording", mark.recording),
  ].join(". ")}.`;
}
