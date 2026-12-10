// SPDX-License-Identifier: Apache-2.0
/**
 * Stamp geometry. Each shape is a set of segments in a 100×100 box, redrawn
 * cleanly from the reference drawings in docs: a swirl, a round pie, an
 * octagon, a square and a honeycomb.
 *
 * `half` lists the segments filled for the "AI-assisted" state: every other
 * segment, so the stamp reads as a pattern rather than a measured fraction.
 */

import type { StampShape } from "../model/aspects";

export interface ShapeGeometry {
  segments: string[];
  half: number[];
}

const C = 50;
const round = (value: number) => Math.round(value * 100) / 100;
const point = (angleDeg: number, radius: number, cx = C, cy = C): [number, number] => {
  const angle = (angleDeg * Math.PI) / 180;
  return [round(cx + radius * Math.cos(angle)), round(cy + radius * Math.sin(angle))];
};
const xy = ([x, y]: [number, number]) => `${x} ${y}`;

function swirl(): ShapeGeometry {
  const radius = 44;
  const count = 6;
  const boundary = (index: number) => {
    const angle = -90 + index * (360 / count);
    // The control point sits halfway out, pushed sideways, so each divider curves like the drawing.
    const control = point(angle - 38, radius * 0.62);
    return { end: point(angle, radius), control };
  };
  const segments = Array.from({ length: count }, (_, index) => {
    const a = boundary(index);
    const b = boundary(index + 1);
    return `M ${C} ${C} Q ${xy(a.control)} ${xy(a.end)} A ${radius} ${radius} 0 0 1 ${xy(b.end)} Q ${xy(b.control)} ${C} ${C} Z`;
  });
  return { segments, half: [0, 2, 4] };
}

function pie(): ShapeGeometry {
  const radius = 44;
  const count = 8;
  const segments = Array.from({ length: count }, (_, index) => {
    const a = point(-90 + index * 45, radius);
    const b = point(-90 + (index + 1) * 45, radius);
    return `M ${C} ${C} L ${xy(a)} A ${radius} ${radius} 0 0 1 ${xy(b)} Z`;
  });
  return { segments, half: [0, 2, 4, 6] };
}

function octagon(): ShapeGeometry {
  const radius = 47;
  const vertex = (index: number) => point(-112.5 + index * 45, radius);
  const segments = Array.from(
    { length: 8 },
    (_, index) => `M ${C} ${C} L ${xy(vertex(index))} L ${xy(vertex(index + 1))} Z`,
  );
  return { segments, half: [0, 2, 4, 6] };
}

function square(): ShapeGeometry {
  const min = 8;
  const max = 92;
  const ring: [number, number][] = [
    [min, min],
    [C, min],
    [max, min],
    [max, C],
    [max, max],
    [C, max],
    [min, max],
    [min, C],
  ];
  const segments = ring.map(
    (corner, index) => `M ${C} ${C} L ${xy(corner)} L ${xy(ring[(index + 1) % ring.length]!)} Z`,
  );
  return { segments, half: [0, 2, 4, 6] };
}

function honeycomb(): ShapeGeometry {
  const r = 17.4;
  const hex = (cx: number, cy: number) =>
    `M ${Array.from({ length: 6 }, (_, index) => xy(point(index * 60, r, cx, cy))).join(" L ")} Z`;
  const centres: [number, number][] = [[C, C]];
  for (let index = 0; index < 6; index += 1) centres.push(point(-90 + index * 60, Math.sqrt(3) * r));
  return { segments: centres.map(([x, y]) => hex(x, y)), half: [1, 3, 5] };
}

export const SHAPES: Record<StampShape, ShapeGeometry> = {
  swirl: swirl(),
  pie: pie(),
  octagon: octagon(),
  square: square(),
  honeycomb: honeycomb(),
};
