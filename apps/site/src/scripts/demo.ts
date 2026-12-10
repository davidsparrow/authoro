// SPDX-License-Identifier: Apache-2.0
// The tracker demo plays by itself only while it is on screen, and only for
// visitors who haven't asked for reduced motion. Everyone else gets controls.

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

for (const video of document.querySelectorAll<HTMLVideoElement>("video[data-autoplay]")) {
  if (reduceMotion.matches) continue;
  video.controls = false;
  video.muted = true;
  new IntersectionObserver(
    ([entry]) => {
      if (entry?.isIntersecting) video.play().catch(() => (video.controls = true));
      else video.pause();
    },
    { threshold: 0.35 },
  ).observe(video);
}

export {};
