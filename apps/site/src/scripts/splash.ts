// SPDX-License-Identifier: Apache-2.0
// The home page's first frame: slow rings spreading from the seal, a few
// drifting motes, and the typing line. Visitors who prefer reduced motion get
// one still frame and the whole line at once.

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

/**
 * Types each line in place. The untyped rest of the line stays in the layout,
 * invisible, so nothing reflows while it types.
 */
function startTyping(root: HTMLElement): void {
  if (reduceMotion.matches) return;
  const lines = [...root.querySelectorAll<HTMLElement>("[data-line]")];
  const texts = lines.map((line) => line.textContent ?? "");
  const parts = lines.map((line) => {
    const typed = document.createElement("span");
    const rest = document.createElement("span");
    rest.className = "rest";
    line.replaceChildren(typed, rest);
    return { typed, rest };
  });
  const caret = document.createElement("span");
  caret.className = "caret";
  root.classList.add("is-typing");

  let line = 0;
  let char = 0;

  function render(): void {
    parts.forEach((part, index) => {
      const text = texts[index] ?? "";
      const shown = index < line ? text.length : index === line ? char : 0;
      part.typed.textContent = text.slice(0, shown);
      part.rest.textContent = text.slice(shown);
    });
    parts[Math.min(line, parts.length - 1)]?.typed.after(caret);
  }

  function next(): void {
    const text = texts[line] ?? "";
    if (char < text.length) {
      char += 1;
      render();
      const typed = text[char - 1];
      const pause = typed === "." || typed === "," ? 200 : 14 + Math.random() * 24;
      window.setTimeout(next, pause);
      return;
    }
    if (line < texts.length - 1) {
      line += 1;
      char = 0;
      render();
      window.setTimeout(next, 360);
      return;
    }
    root.classList.remove("is-typing");
    root.classList.add("is-typed");
  }

  render();
  window.setTimeout(next, 600);
}

const canvas = document.querySelector<HTMLCanvasElement>("[data-splash-canvas]");
const anchor = document.querySelector<HTMLElement>("[data-splash-seal]");
const typing = document.querySelector<HTMLElement>("[data-typing]");
if (canvas && anchor) startCanvas(canvas, anchor);
if (typing) startTyping(typing);

export {};
