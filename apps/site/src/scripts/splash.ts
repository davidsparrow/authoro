// SPDX-License-Identifier: Apache-2.0
// The home page's first frame: slow rings spreading from the seal, a few
// drifting motes, and the moving line under the heading. Visitors who prefer
// reduced motion get one still frame and a still line.

import { TAGLINE_ENDINGS, TAGLINE_PREFIX } from "../site";

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

interface Mote {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
  phase: number;
}

const RING_PERIOD_MS = 14000;
const RING_COUNT = 5;
const MOTE_COUNT = 42;

function startCanvas(canvas: HTMLCanvasElement, anchor: HTMLElement): void {
  const context = canvas.getContext("2d");
  if (!context) return;
  const ctx = context;

  let width = 0;
  let height = 0;
  let cx = 0;
  let cy = 0;
  let frame = 0;
  let onScreen = true;
  let last = performance.now();

  const motes: Mote[] = Array.from({ length: MOTE_COUNT }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 0.5 + Math.random() * 1.3,
    vx: (Math.random() - 0.5) * 0.000004,
    vy: -(0.000003 + Math.random() * 0.000008),
    alpha: 0.12 + Math.random() * 0.3,
    phase: Math.random() * Math.PI * 2,
  }));

  function measure(): void {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const box = canvas.getBoundingClientRect();
    const seal = anchor.getBoundingClientRect();
    width = box.width;
    height = box.height;
    cx = seal.left + seal.width / 2 - box.left;
    cy = seal.top + seal.height / 2 - box.top;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function draw(time: number, step: number): void {
    ctx.clearRect(0, 0, width, height);

    const reach = Math.hypot(Math.max(cx, width - cx), Math.max(cy, height - cy));
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, reach * 0.9);
    glow.addColorStop(0, "rgba(57, 181, 74, 0.17)");
    glow.addColorStop(0.3, "rgba(57, 181, 74, 0.05)");
    glow.addColorStop(1, "rgba(10, 12, 11, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    ctx.lineWidth = 1;
    for (let i = 0; i < RING_COUNT; i += 1) {
      const progress = (time / RING_PERIOD_MS + i / RING_COUNT) % 1;
      const radius = 70 + progress * reach;
      const fade = Math.min(1, progress * 8) * (1 - progress) ** 2;
      ctx.strokeStyle = `rgba(214, 238, 220, ${(fade * 0.2).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (const mote of motes) {
      mote.x = (mote.x + mote.vx * step + 1) % 1;
      mote.y = (mote.y + mote.vy * step + 1) % 1;
      const twinkle = 0.6 + 0.4 * Math.sin(time / 1800 + mote.phase);
      ctx.fillStyle = `rgba(232, 244, 236, ${(mote.alpha * twinkle).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(mote.x * width, mote.y * height, mote.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function tick(now: number): void {
    const step = Math.min(now - last, 64);
    last = now;
    draw(now, step);
    frame = requestAnimationFrame(tick);
  }

  function play(): void {
    cancelAnimationFrame(frame);
    if (reduceMotion.matches) {
      draw(RING_PERIOD_MS * 0.37, 0);
      return;
    }
    if (!onScreen || document.hidden) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  measure();
  play();

  new ResizeObserver(() => {
    measure();
    if (reduceMotion.matches || !onScreen) draw(RING_PERIOD_MS * 0.37, 0);
  }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    onScreen = entry?.isIntersecting ?? true;
    if (onScreen) play();
    else cancelAnimationFrame(frame);
  }).observe(canvas);
  document.addEventListener("visibilitychange", play);
  reduceMotion.addEventListener("change", play);
}

/** How the moving line paces itself, in milliseconds. */
const TYPE_MS = 52;
const ERASE_MS = 26;
const HOLD_MS = 2100;
const LAST_HOLD_MS = 2800;
const GAP_MS = 380;

/**
 * Keeps the prefix in place and types each ending, waits, then erases it and
 * types the next, round and round. It starts on the first ending already
 * typed, which is what the page shows without JavaScript. The button pauses
 * it on a whole ending, and it rests while the tab or the splash is out of
 * sight. Visitors who prefer reduced motion keep the first ending, still.
 */
function startTagline(root: HTMLElement): void {
  const live = root.querySelector<HTMLElement>("[data-tagline-live]");
  const button = root.querySelector<HTMLButtonElement>("[data-tagline-pause]");
  if (!live || !button || reduceMotion.matches || TAGLINE_ENDINGS.length < 2) return;

  const prefix = document.createElement("span");
  prefix.textContent = TAGLINE_PREFIX;
  const typed = document.createElement("span");
  const caret = document.createElement("span");
  caret.className = "caret";
  live.replaceChildren(prefix, typed, caret);

  let index = 0;
  let shown = TAGLINE_ENDINGS[0]!.length;
  let phase: "hold" | "erase" | "gap" | "type" = "hold";
  let timer = 0;
  let paused = false;
  let onScreen = true;

  const ending = () => TAGLINE_ENDINGS[index]!;

  function render(): void {
    typed.textContent = ending().slice(0, shown);
    root.classList.toggle("is-moving", phase === "erase" || phase === "type");
  }

  function delay(): number {
    if (phase === "hold") return index === TAGLINE_ENDINGS.length - 1 ? LAST_HOLD_MS : HOLD_MS;
    if (phase === "erase") return ERASE_MS;
    if (phase === "gap") return GAP_MS;
    const last = ending()[shown - 1];
    return last === "," ? 180 : TYPE_MS * (0.6 + Math.random() * 0.8);
  }

  function step(): void {
    if (phase === "hold") {
      phase = "erase";
    } else if (phase === "erase") {
      shown -= 1;
      if (shown <= 0) {
        shown = 0;
        phase = "gap";
      }
    } else if (phase === "gap") {
      index = (index + 1) % TAGLINE_ENDINGS.length;
      phase = "type";
    } else {
      shown += 1;
      if (shown >= ending().length) phase = "hold";
    }
    render();
    schedule();
  }

  function schedule(): void {
    window.clearTimeout(timer);
    if (paused || !onScreen || document.hidden) return;
    timer = window.setTimeout(step, delay());
  }

  function setPaused(value: boolean): void {
    paused = value;
    if (paused && phase !== "hold") {
      // Rest on a whole ending, never half a word.
      if (phase === "gap") index = (index + 1) % TAGLINE_ENDINGS.length;
      shown = ending().length;
      phase = "hold";
      render();
    }
    button!.setAttribute("aria-pressed", String(paused));
    root.classList.toggle("is-paused", paused);
    schedule();
  }

  button.hidden = false;
  button.addEventListener("click", () => setPaused(!paused));
  document.addEventListener("visibilitychange", schedule);
  new IntersectionObserver(([entry]) => {
    onScreen = entry?.isIntersecting ?? true;
    schedule();
  }).observe(root);
  reduceMotion.addEventListener("change", () => {
    if (reduceMotion.matches) setPaused(true);
  });

  root.classList.add("is-running");
  render();
  schedule();
}

const canvas = document.querySelector<HTMLCanvasElement>("[data-splash-canvas]");
const anchor = document.querySelector<HTMLElement>("[data-splash-seal]");
const tagline = document.querySelector<HTMLElement>("[data-tagline]");
if (canvas && anchor) startCanvas(canvas, anchor);
if (tagline) startTagline(tagline);

export {};
