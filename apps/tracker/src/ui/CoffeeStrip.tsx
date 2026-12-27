// SPDX-License-Identifier: Apache-2.0
//
// The interview's progress: eight line drawings of a cup of coffee being made,
// from planting the tree to the first sip. Finished phases are lit, the current
// one is half lit, the rest stay dark. Drawn on a 48 by 48 grid; the strokes and
// colours come from styles.css.

import type { JSX } from "preact";
import { COFFEE_PHASES } from "./progress";

const ART: Record<(typeof COFFEE_PHASES)[number], JSX.Element> = {
  Plant: (
    <>
      <path d="M5 41c6-3.5 12.5-5 19-5s13 1.5 19 5" />
      <path d="M24 36V20" />
      <path d="M24 29c-6.5 0-10.5-3.8-10.5-9.5 6 0 10.5 3.8 10.5 9.5z" />
      <path d="M24 24c6.5 0 10.5-3.8 10.5-9.5-6 0-10.5 3.8-10.5 9.5z" />
      <path d="M24 20c0-3 1-5 2.5-6.5" />
      <circle class="dot" cx="13" cy="44" r="1" />
      <circle class="dot" cx="35" cy="44" r="1" />
      <circle class="dot" cx="24" cy="44.5" r="1" />
    </>
  ),
  Harvest: (
    <>
      <path d="M4 8c9 .5 17 3.5 24 9" />
      <path d="M10.5 8.6c0-4 2.8-6.5 7-6.3-.3 4-3 6.3-7 6.3z" />
      <path d="M22 13c3.5-2.6 7.5-2.8 11-.4-3.4 2.6-7.4 2.8-11 .4z" />
      <path d="M17 10v4M25 15l.6 3.2" />
      <circle cx="17" cy="17" r="3" />
      <circle cx="26" cy="21.2" r="3" />
      <circle cx="15" cy="30" r="3" />
      <circle cx="21.5" cy="30" r="3" />
      <circle cx="28" cy="30" r="3" />
      <circle cx="34.5" cy="30" r="3" />
      <path d="M7 33h34l-3.5 11h-27z" />
      <path d="M9.5 38.5h29" />
    </>
  ),
  Dry: (
    <>
      <circle cx="34" cy="11" r="4.5" />
      <path d="M34 3v1.5M34 17.5V19M26 11h1.5M40.5 11H42M28.3 5.3l1.1 1.1M38.6 15.6l1.1 1.1M28.3 16.7l1.1-1.1M38.6 6.4l1.1-1.1" />
      <path d="M4 30h40M4 27v3M44 27v3M9 30v13M39 30v13M9 37h30" />
      <path
        class="bean"
        d="M9.5 27.4l2.8-.5M16 27.2l2.8.4M22.5 27.5l2.8-.4M29 27.2l2.8.5M35.5 27.4l2.8-.3M13 24.6l2.6.6M26 24.4l2.7-.5"
      />
    </>
  ),
  Ship: (
    <>
      <path d="M4 31h40l-5.5 8.5h-29z" />
      <rect x="9" y="23.5" width="14" height="7.5" rx="2.5" />
      <rect x="25" y="23.5" width="14" height="7.5" rx="2.5" />
      <rect x="17" y="16" width="14" height="7.5" rx="2.5" />
      <path d="M13 27.2h6M29 27.2h6M21 19.7h6" />
      <path d="M2 44.5c2.3-1.6 4.7-1.6 7 0s4.7 1.6 7 0 4.7-1.6 7 0 4.7 1.6 7 0 4.7-1.6 7 0 4.7 1.6 7 0" />
      <path d="M36 10c1.4-1.6 3-1.6 4 0 1-1.6 2.6-1.6 4 0" />
    </>
  ),
  Roast: (
    <>
      <path d="M6 25h29c0 5.8-5.2 9.5-14.5 9.5S6 30.8 6 25z" />
      <path d="M35 27.5l9-2.5" />
      <path class="bean" d="M11.5 22.6l2.8-.5M18 21.6l2.8.4M24.5 22.2l2.8-.4M15 19l2.6.5M21.5 18.8l2.6-.5" />
      <path d="M14 13c-1.8-1.8 1.8-3.4 0-5.6M20.5 12c-1.8-1.8 1.8-3.4 0-5.6M27 13c-1.8-1.8 1.8-3.4 0-5.6" />
      <path d="M13.5 45.5c-2 0-3.3-1.4-3.3-3.1 0-2.2 2-2.9 2.2-5.4.9.8 1.3 1.7 1.1 2.7.9-.5 1.4-1.5 1.4-2.7 1.5 1.5 1.9 3.4 1.9 5.4 0 1.7-1.3 3.1-3.3 3.1zM20.5 45.5c-2 0-3.3-1.4-3.3-3.1 0-2.2 2-2.9 2.2-5.4.9.8 1.3 1.7 1.1 2.7.9-.5 1.4-1.5 1.4-2.7 1.5 1.5 1.9 3.4 1.9 5.4 0 1.7-1.3 3.1-3.3 3.1zM27.5 45.5c-2 0-3.3-1.4-3.3-3.1 0-2.2 2-2.9 2.2-5.4.9.8 1.3 1.7 1.1 2.7.9-.5 1.4-1.5 1.4-2.7 1.5 1.5 1.9 3.4 1.9 5.4 0 1.7-1.3 3.1-3.3 3.1z" />
    </>
  ),
  Grind: (
    <>
      <rect x="12" y="25" width="24" height="18" rx="2" />
      <path d="M18 33h12" />
      <circle class="dot" cx="24" cy="37.5" r="1.2" />
      <path d="M14 25l3.5-6.5h13L34 25" />
      <path d="M24 18.5V12h11M35 12V7.5" />
      <circle cx="35" cy="6" r="1.8" />
    </>
  ),
  Pour: (
    <>
      <path d="M4 20l2.2-9.5h9.6L18 20z" />
      <path d="M7.2 10.5c0-2.2 1.8-3.6 3.8-3.6s3.8 1.4 3.8 3.6M11 6.9V5.3" />
      <path d="M5.6 12.2C2.4 12.6 1.8 17.6 4.4 19.4" />
      <path d="M17 17.5c3-.5 4-2.5 5-5.5s3-4.5 6.5-3.5l1 1.6" />
      <path class="stream" d="M29.5 13v8.5" />
      <path d="M20 24h19l-5 8h-9z" />
      <path d="M22 33h15v5.5c0 3-2.5 5.5-5.5 5.5h-4c-3 0-5.5-2.5-5.5-5.5z" />
      <path d="M37 35c3.2 0 3.2 5.5 0 5.5" />
    </>
  ),
  Sip: (
    <>
      <path d="M12 44v-8.5C8 33 6 28.5 6 23.5 6 14.5 12.5 7 21 7c5.6 0 9.4 3 10.6 7.6l.5 2.4c1.4 1 2.4 2.2 2.4 3.2 0 .8-.8 1.3-2 1.3h-.4c.6.8.6 1.6 0 2.2.6.6.6 1.4-.2 2 0 2.8-1.6 4.8-4.4 5.4-1.4.3-2.8.3-3.8.3V44" />
      <path d="M13.5 20.5c-2 0-3.2 1.5-3.2 3.3s1.2 3.3 3.2 3.3" />
      <path d="M20 16.5c1.1-1.4 3-1.4 4.1 0" />
      <circle class="dot soft" cx="24" cy="23" r="1.8" />
      <g transform="rotate(-28 33 24.5)">
        <path d="M33 24.5h9.5V29c0 2.5-2 4.5-4.5 4.5h-.5c-2.5 0-4.5-2-4.5-4.5z" />
        <path d="M42.5 26c3 0 3 4.5 0 4.5" />
      </g>
      <path d="M38 14c-1.4-1.4 1.4-2.8 0-4.6M42 15c-1.4-1.4 1.4-2.8 0-4.6" />
    </>
  ),
};

/** `phase` is the current phase's position; -1 (set-up, before the first song) lights none. */
export function CoffeeStrip(props: { phase: number }) {
  return (
    <ol class="coffee" aria-hidden="true" data-testid="coffee">
      {COFFEE_PHASES.map((name, position) => (
        <li
          key={name}
          data-phase={name}
          class={position < props.phase ? "done" : position === props.phase ? "now" : undefined}
        >
          <svg viewBox="0 0 48 48">
            <title>{name}</title>
            {ART[name]}
          </svg>
        </li>
      ))}
    </ol>
  );
}
