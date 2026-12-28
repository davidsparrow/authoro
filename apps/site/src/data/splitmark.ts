// SPDX-License-Identifier: Apache-2.0
// The SplitMark: seven strips that show what an artist declared about AI in
// each part of a song, and how the song and the recording are shared. Drawn
// at build time as an SVG string, on a 240-unit square. AGENTS.md has the
// rule for what a strip may show.

/** How much AI the artist declared, as the filled part of a strip. Null is "not declared". */
export type Level = 0 | 0.1 | 0.25 | 0.5 | 0.75 | 0.9 | 1 | null;

export interface SplitMarkSong {
  /** Lyrics, melody, vocals, instruments, and production, mix and master. */
  parts: [Level, Level, Level, Level, Level];
  /** Each person's share, largest first: the song, then the recording. */
  shares: [number[], number[]];
  /** The artist says everyone on the strip has agreed: the song, then the recording. */
  agreed: [boolean, boolean];
}

/** A made-up song that shows every pattern the mark has. */
export const SAMPLE_SONG: SplitMarkSong = {
  parts: [0, 0.1, null, 0.75, 0.25],
  shares: [
    [0.6, 0.4],
    [0.5, 0.3, 0.2],
  ],
  agreed: [true, false],
};

const LINE =
  'fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2"';
const ICONS = [
  '<path d="M3.6 20.4 5 14.9 13.7 6.2l4.1 4.1L9.1 19zM15.2 4.7l1.3-1.3a1.7 1.7 0 0 1 2.4 0l1.7 1.7a1.7 1.7 0 0 1 0 2.4l-1.3 1.3z"/>',
  '<path d="M8.4 6.1a1.3 1.3 0 0 1 1-1.3l9.4-2.3A1.2 1.2 0 0 1 20.3 3.7V16a3.4 3.2 0 1 1-2.4-3.05V8L10.8 9.7v8.6A3.4 3.2 0 1 1 8.4 15.25z"/>',
  `<rect x="8.2" y="2" width="7.6" height="12.6" rx="3.8"/><path ${LINE} d="M4.9 11.2a7.1 7.1 0 0 0 14.2 0M12 18.4v3.2"/>`,
  '<path fill-rule="evenodd" d="M5 4.5h14a2.3 2.3 0 0 1 2.3 2.3v10.4a2.3 2.3 0 0 1-2.3 2.3H5a2.3 2.3 0 0 1-2.3-2.3V6.8A2.3 2.3 0 0 1 5 4.5zM7.3 4.5v8.3h3V4.5zM13.7 4.5v8.3h3V4.5z"/>',
  `<path ${LINE} d="M5 3v18M12 3v18M19 3v18"/><rect x="1.9" y="13" width="6.2" height="4.6" rx="1.4"/><rect x="8.9" y="5.5" width="6.2" height="4.6" rx="1.4"/><rect x="15.9" y="11" width="6.2" height="4.6" rx="1.4"/>`,
  `<circle ${LINE} cx="12" cy="12" r="9.3"/><path ${LINE} d="M15.3 14.6a4.2 4.2 0 1 1 0-5.2"/>`,
  `<circle ${LINE} cx="12" cy="12" r="9.3"/><path ${LINE} d="M9.8 17V7.3h2.9a2.9 2.9 0 0 1 0 5.8H9.8"/>`,
];
const LABELS = ["LYR", "MEL", "VOC", "INS", "PRO", "SNG", "REC"];

const SEAL =
  "M653 491 752.2 286.5 851.4 491 948 690.2C888.8 707.7 833.3 730.3 781.6 756.1L752.2 695.5 676.6 851.1C828.2 754.2 1022.6 678 1254.2 686.7 1223 436 1009.2 241.9 750 241.9 469.4 241.9 241.9 469.4 241.9 750 241.9 877.2 288.6 993.5 365.9 1082.6ZM511.4 1198.7C582.5 1236.6 663.7 1258.1 750 1258.1 838.7 1258.1 922.1 1235.3 994.7 1195.3L856.2 909.8C909.9 876.3 963.3 849.9 1015.4 829.1L1136.9 1079.3C1212.4 990.6 1258.1 875.6 1258.1 750 1258.1 744.8 1258 739.6 1257.8 734.4 1042.5 759.3 753.2 863.6 511.4 1198.7Z";

const n = (value: number) => Number(value.toFixed(2));

/** The two drawings the site uses: with words for the large mark, icons only for the tiny one. */
const DRAWINGS = {
  words: {
    pad: 24,
    h: 19,
    radius: 43,
    gap: 8,
    x: 84,
    corner: 4,
    frame: 3,
    inset: 4,
    slit: 2.5,
    pitch: 3.6,
    dot: 1.8,
  },
  icons: {
    pad: 20,
    h: 22,
    radius: 43,
    gap: 6,
    x: 54,
    corner: 5,
    frame: 3,
    inset: 4,
    slit: 2.5,
    pitch: 5,
    dot: 2.2,
  },
} as const;

/** Where each of the seven strips sits in the large drawing, for the key. */
export function stripTop(index: number, drawing: keyof typeof DRAWINGS = "words"): number {
  const { pad, h, gap } = DRAWINGS[drawing];
  const between = 240 - 2 * pad - 7 * h - 5 * gap;
  return index < 5 ? pad + index * (h + gap) : pad + 5 * h + 4 * gap + between + (index - 5) * (h + gap);
}

/**
 * The mark's inner SVG. `id` keeps its clips and masks apart from another
 * mark on the same page. Ink is currentColor, so the page picks the theme.
 */
export function splitMarkContent(
  song: SplitMarkSong,
  id: string,
  drawing: keyof typeof DRAWINGS,
  /** 0 leaves the seal out. */
  sealOpacity: number,
): string {
  const d = DRAWINGS[drawing];
  const words = drawing === "words";
  const end = 240 - d.pad;
  const rect = (x: number, y: number, w: number, extra = "") =>
    `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${d.h}" ${extra}/>`;
  const clip = (key: string, x: number, y: number, w: number, inner: string) =>
    `<clipPath id="${id}-${key}">${rect(x, y, w, `rx="${d.corner}"`)}</clipPath><g clip-path="url(#${id}-${key})">${inner}</g>`;
  // Lato's heaviest weight here is semibold: a hairline in the same ink gives the labels their weight.
  const text = (value: string | number, x: number, cy: number, size: number, anchor = "start") =>
    `<text x="${n(x)}" y="${n(cy + size * 0.36)}" font-size="${n(size)}" text-anchor="${anchor}" font-weight="600" stroke="currentColor" stroke-width="${n(size * 0.045)}">${value}</text>`;

  let strips = "";
  for (let i = 0; i < 7; i += 1) {
    const y = stripTop(i, drawing);
    const cy = y + d.h / 2;
    const size = words ? 18 : 23;
    const iconX = d.pad + (words ? 10 : 12) - size / 2;
    strips += `<g transform="translate(${n(iconX)} ${n(cy - size / 2)}) scale(${n(size / 24)})">${ICONS[i]}</g>`;
    if (words) strips += text(LABELS[i]!, d.pad + 25, cy, 13);

    if (i < 5) {
      const level = song.parts[i]!;
      if (level === null) {
        strips += `<rect x="${n(d.x + 0.9)}" y="${n(y + 0.9)}" width="${n(end - d.x - 1.8)}" height="${n(d.h - 1.8)}" rx="${d.corner}" fill="none" stroke="currentColor" stroke-width="${d.dot}" stroke-dasharray="${n(d.dot * 0.8)} ${n(d.dot * 2.7)}" stroke-linecap="round"/>`;
        continue;
      }
      const label = words && level ? d.h * 1.05 : 0;
      const stop = end - label;
      const width = stop - d.x;
      const least = d.h * 0.6;
      // Where the AI part starts. The smallest slice is drawn wider, so it stays visible.
      const cut =
        level === 0
          ? stop
          : level === 1
            ? d.x
            : Math.min(stop - least, Math.max(d.x + least, d.x + width * (1 - level)));
      let inner = level < 1 ? rect(d.x, y, cut - d.x - (level ? d.slit : 0)) : "";
      if (level) {
        let lines = "";
        for (let q = cut + d.pitch * 0.2; q < stop - 0.2; q += d.pitch) {
          lines += `M${n(q + d.pitch * 0.2)} ${n(y)}v${d.h}`;
        }
        inner += `<path d="${lines}" stroke="currentColor" stroke-width="${n(d.pitch * 0.36)}"/>`;
      }
      strips += clip(`s${i}`, d.x, y, width, inner);
      if (label) strips += text("AI", end - d.h * 0.46, cy, d.h * 0.64, "middle");
      continue;
    }

    const shares = song.shares[i - 5]!;
    const box = end - d.h;
    const stop = box - (words ? 24 : 7);
    let q: number = d.x;
    const inner = shares
      .map((share, index) => {
        const last = index === shares.length - 1;
        const next = last ? stop : q + share * (stop - d.x);
        const piece = rect(q, y, next - q - (last ? 0 : d.slit));
        q = next;
        return piece;
      })
      .join("");
    strips += clip(`s${i}`, d.x, y, stop - d.x, inner);
    if (words) strips += text(shares.length, box - 12, cy, 14, "middle");
    if (song.agreed[i - 5]) {
      const s = d.h * 0.62;
      const tick = `M${n(box + d.h / 2 - s * 0.5)} ${n(cy + s * 0.04)}l${n(s * 0.34)} ${n(s * 0.34)} ${n(s * 0.66)}-${n(s * 0.72)}`;
      strips += `<mask id="${id}-t${i}" maskUnits="userSpaceOnUse" x="0" y="0" width="240" height="240">${rect(box, y, d.h, `rx="${d.corner}" fill="#fff"`)}<path fill="none" stroke="#000" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" d="${tick}"/></mask>${rect(box, y, d.h, `mask="url(#${id}-t${i})"`)}`;
    } else {
      strips += `<rect x="${n(box + 1.2)}" y="${n(y + 1.2)}" width="${n(d.h - 2.4)}" height="${n(d.h - 2.4)}" rx="${d.corner - 1}" fill="none" stroke="currentColor" stroke-width="2.2"/>`;
    }
  }

  // The seal is a faint watermark in the lower right, level with the middle of
  // the PRO strip, and shows lighter through the strips. Only the large drawing has it.
  let seal = "";
  if (words && sealOpacity > 0) {
    const top = stripTop(4) + d.h / 2;
    const place = `translate(${top} ${top}) scale(.0776) translate(-241 -241)`;
    seal = `<path transform="${place}" d="${SEAL}" opacity="${sealOpacity}"/>`;
    strips = `<mask id="${id}-w" maskUnits="userSpaceOnUse" x="0" y="0" width="240" height="240"><rect width="240" height="240" fill="#fff"/><path transform="${place}" d="${SEAL}" fill="#000" opacity="${sealOpacity}"/></mask><g mask="url(#${id}-w)">${strips}</g>`;
  }
  const edge = d.inset + d.frame / 2;
  const frame = `<rect x="${edge}" y="${edge}" width="${240 - 2 * edge}" height="${240 - 2 * edge}" rx="${d.radius - edge}" fill="none" stroke="currentColor" stroke-width="${d.frame}"/>`;
  return `<g id="${id}" fill="currentColor">${seal}${strips}</g>${frame}`;
}

/** The mark's rounded square, for the plate behind it. */
export const PLATE_RADIUS = 43;

export interface Callout {
  key: string;
  /** Green for the five parts, orange for the song, red for the recording, ink for the seal. */
  tone: "part" | "song" | "recording" | "seal";
  name: string;
  text: string;
  side: "left" | "right";
  /** Where the arrow leaves the underline, on the key's 1200 by 650 stage. CSS places the words at the same point. */
  from: [number, number];
  /** Where the arrow's tip lands, in the mark's own 240 units. */
  to: [number, number];
  /** The part of the mark shown beside the words on a phone: x, width and strip. The seal shows itself. */
  crop?: [number, number, number];
}

const middle = (index: number) => stripTop(index) + 9.5;

export const CALLOUTS: Callout[] = [
  {
    key: "lyrics",
    tone: "part",
    name: "Lyrics.",
    text: "A solid strip: the artist declares no AI.",
    side: "left",
    from: [268, 84],
    to: [20, middle(0)],
    crop: [20, 200, 0],
  },
  {
    key: "melody",
    tone: "part",
    name: "Melody.",
    text: "Fine lines are AI. A sliver means very little.",
    side: "right",
    from: [932, 84],
    to: [219, middle(1)],
    crop: [20, 200, 1],
  },
  {
    key: "vocals",
    tone: "part",
    name: "Vocals.",
    text: "A dotted outline: nothing declared yet.",
    side: "left",
    from: [218, 222],
    to: [20, middle(2)],
    crop: [20, 200, 2],
  },
  {
    key: "instruments",
    tone: "part",
    name: "Instruments.",
    text: "More lines, more AI. This one says heavy.",
    side: "right",
    from: [982, 222],
    to: [219, middle(3)],
    crop: [20, 200, 3],
  },
  {
    key: "production",
    tone: "part",
    name: "Production.",
    text: "Mixing and mastering are in this strip too.",
    side: "left",
    from: [204, 378],
    to: [20, middle(4)],
    crop: [20, 200, 4],
  },
  {
    key: "seal",
    tone: "seal",
    name: "The Authoro seal.",
    text: "Always the same, whatever the strips say.",
    side: "right",
    from: [996, 350],
    to: [204, 160.5],
  },
  {
    key: "song",
    tone: "song",
    name: "Song.",
    text: "One block a person, sized by share.",
    side: "left",
    from: [218, 516],
    to: [20, middle(5)],
    crop: [20, 156, 5],
  },
  {
    key: "song-agreed",
    tone: "song",
    name: "Ticked.",
    text: "The artist says everyone on the song agreed.",
    side: "right",
    from: [982, 494],
    to: [219, middle(5)],
    crop: [174, 46, 5],
  },
  {
    key: "recording",
    tone: "recording",
    name: "Recording.",
    text: "Its own people, with their own shares.",
    side: "left",
    from: [268, 640],
    to: [20, middle(6)],
    crop: [20, 156, 6],
  },
  {
    key: "recording-agreed",
    tone: "recording",
    name: "Not ticked.",
    text: "The artist hasn't said everyone agreed.",
    side: "right",
    from: [932, 628],
    to: [219, middle(6)],
    crop: [174, 46, 6],
  },
];

/** What a screen reader hears for the sample. */
export const SAMPLE_LABEL =
  "A sample SplitMark: a rounded square holding seven strips. Five are for the parts of a song, and two show who shares the song and the recording.";
