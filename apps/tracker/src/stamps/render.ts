// SPDX-License-Identifier: Apache-2.0
/**
 * Stamps as SVG strings, so the same drawing appears on the song page, the
 * printable split sheet and the stamp sheet in an export pack.
 *
 * The four declared states differ by fill and by line, so they stay distinct
 * in greyscale and in print:
 *
 *   solid    every segment filled, solid lines
 *   half     every other segment filled, solid lines
 *   outline  no fill, solid lines
 *   dashed   no fill, dashed grey lines, no number
 */

import { sealSvg } from "../brand";
import { DECLARATION_OPTIONS, type StampFill, type StampShape, type StampView } from "../model/aspects";
import { SHAPES } from "./shapes";

const INK = "#1d1b1c";
const PAPER = "#ffffff";
const FAINT = "#8a8a8a";

export function escapeXml(value: string): string {
  return value.replace(/[<>&"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

export interface StampDrawing {
  shape: StampShape;
  colour: string;
  fill: StampFill;
  /** Shown in the centre; 0 draws no number. */
  sources: number;
  title: string;
}

/** The stamp's inner SVG content, in a 100×100 box. */
export function stampContent(drawing: StampDrawing): string {
  const { segments, half } = SHAPES[drawing.shape];
  const dashed = drawing.fill === "dashed";
  const stroke = dashed ? FAINT : INK;
  const lines = `stroke="${stroke}" stroke-width="2.4" stroke-linejoin="round"${dashed ? ' stroke-dasharray="4 3"' : ""}`;
  const paths = segments
    .map((d, index) => {
      const filled = drawing.fill === "solid" || (drawing.fill === "half" && half.includes(index));
      return `<path d="${d}" fill="${filled ? drawing.colour : PAPER}" ${lines}/>`;
    })
    .join("");
  const badge =
    drawing.sources > 0
      ? `<circle cx="50" cy="50" r="12.5" fill="${PAPER}" stroke="${INK}" stroke-width="2.4"/><text x="50" y="50" dy="0.36em" text-anchor="middle" font-family="Geist, ui-sans-serif, system-ui, sans-serif" font-weight="800" font-size="16" fill="${INK}">${drawing.sources}</text>`
      : "";
  return `<title>${escapeXml(drawing.title)}</title>${paths}${badge}`;
}

export function stampSvg(drawing: StampDrawing, size = 64): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 104 104" width="${size}" height="${size}" role="img">${stampContent(drawing)}</svg>`;
}

export function drawingFor(view: StampView): StampDrawing {
  return {
    shape: view.aspect.shape,
    colour: view.aspect.colour,
    fill: view.fill,
    sources: view.sources,
    title: `${view.aspect.label}: ${view.declarationLabel}. ${view.sourceCaption}.`,
  };
}

export interface StampSheet {
  title: string;
  subtitle: string;
  preparedBy: string;
  date: string;
  stamps: StampView[];
}

/** A standalone stamp sheet with the seal, for an export pack. */
export function stampSheetSvg(sheet: StampSheet): string {
  const width = 820;
  const columns = 5;
  const cell = width / columns;
  const top = 150;
  const height = top + 260 + DECLARATION_OPTIONS.length * 26 + 90;
  const stamps = sheet.stamps
    .map((view, index) => {
      const x = index * cell;
      const drawing = drawingFor(view);
      return [
        `<svg x="${x + (cell - 110) / 2}" y="${top}" width="110" height="110" viewBox="-2 -2 104 104">${stampContent(drawing)}</svg>`,
        `<text x="${x + cell / 2}" y="${top + 140}" text-anchor="middle" font-size="15" font-weight="600">${escapeXml(view.caption)}</text>`,
        `<text x="${x + cell / 2}" y="${top + 162}" text-anchor="middle" font-size="13" fill="#444">${escapeXml(view.declarationLabel)}</text>`,
        `<text x="${x + cell / 2}" y="${top + 182}" text-anchor="middle" font-size="12" fill="#666">${escapeXml(view.sourceCaption)}</text>`,
      ].join("");
    })
    .join("");
  const legendTop = top + 240;
  const legend = DECLARATION_OPTIONS.map((option, index) => {
    const y = legendTop + index * 26;
    const mini = `<svg x="40" y="${y - 15}" width="20" height="20" viewBox="-2 -2 104 104">${stampContent({ shape: "pie", colour: "#9a9a9a", fill: option.fill, sources: 0, title: option.label })}</svg>`;
    return `${mini}<text x="70" y="${y}" font-size="13" fill="#333">${escapeXml(option.legend)}</text>`;
  }).join("");
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" font-family="Geist, ui-sans-serif, system-ui, sans-serif" fill="${INK}">`,
    `<rect width="100%" height="100%" fill="${PAPER}"/>`,
    sealSvg(INK, 44, 40, 34),
    `<text x="96" y="56" font-size="13" letter-spacing="0.08em" fill="#555">PREPARED WITH AUTHORO</text>`,
    `<text x="96" y="80" font-size="22" font-family="Newsreader, Georgia, serif">${escapeXml(sheet.title)}</text>`,
    `<text x="40" y="114" font-size="13" fill="#555">${escapeXml(sheet.subtitle)}</text>`,
    stamps,
    `<text x="40" y="${legendTop - 28}" font-size="12" letter-spacing="0.08em" fill="#555">HOW TO READ THE STAMPS</text>`,
    legend,
    `<text x="40" y="${legendTop + DECLARATION_OPTIONS.length * 26 + 14}" font-size="12" fill="#555">The number is how many separate sources back each declaration. Everything here was supplied by ${escapeXml(sheet.preparedBy)} on ${escapeXml(sheet.date)}.</text>`,
    `<text x="40" y="${legendTop + DECLARATION_OPTIONS.length * 26 + 34}" font-size="12" fill="#555">Not a registration, not a contract, not legal advice.</text>`,
    `</svg>`,
  ].join("");
}
