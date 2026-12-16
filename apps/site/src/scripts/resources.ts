// SPDX-License-Identifier: Apache-2.0
// The Resources wall. Without this script the cards sit in CSS columns, which
// read down each column. This places them in reading order instead, each in
// the shortest column (one to five of them, at least --min-column wide), and
// shows the chips that filter by category. A chip's category goes in the
// address, so a filtered view can be shared. It also makes each card's i work
// by touch: the first tap shows the note, which links to the pricing page.

function start(wall: HTMLElement, filters: HTMLElement, status: HTMLElement): void {
  const tiles = [...wall.children].filter((child): child is HTMLElement => child instanceof HTMLElement);
  const cards = tiles.filter((tile) => tile.dataset.category);
  const buttons = [...filters.querySelectorAll<HTMLButtonElement>("button[data-filter]")];
  const known = new Set(buttons.map((button) => button.dataset.filter));
  let lastWidth = -1;
  let frame = 0;

  function minColumn(): number {
    const value = getComputedStyle(wall).getPropertyValue("--min-column").trim();
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    return (parseFloat(value) || 16.5) * (value.endsWith("rem") ? rem : 1);
  }

  function layout(): void {
    const width = wall.clientWidth;
    lastWidth = width;
    const count = Math.max(1, Math.min(5, Math.floor(width / minColumn())));
    // Whole-pixel column edges, so neighbouring cards meet without a seam.
    const edges = Array.from({ length: count + 1 }, (_, index) => Math.round((index * width) / count));
    const heights = new Array<number>(count).fill(0);
    for (const tile of tiles) {
      if (tile.hidden) continue;
      let column = 0;
      for (let index = 1; index < count; index += 1) if (heights[index]! < heights[column]!) column = index;
      tile.style.width = `${edges[column + 1]! - edges[column]!}px`;
      tile.style.transform = `translate(${edges[column]}px, ${heights[column]}px)`;
      heights[column]! += tile.offsetHeight;
    }
    wall.style.height = `${Math.max(...heights)}px`;
  }

  function schedule(): void {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(layout);
  }

  function show(wanted: string, announce: boolean): void {
    const filter = known.has(wanted) ? wanted : "all";
    let shown = 0;
    for (const card of cards) {
      card.hidden = filter !== "all" && card.dataset.category !== filter;
      if (!card.hidden) shown += 1;
    }
    let label = "";
    for (const button of buttons) {
      const on = button.dataset.filter === filter;
      button.setAttribute("aria-pressed", String(on));
      if (on) label = button.dataset.label ?? "";
    }
    if (announce) {
      status.textContent =
        filter === "all" ? `Showing all ${shown} resources.` : `Showing ${shown}: ${label}.`;
    }
    layout();
  }

  for (const button of buttons) {
    button.addEventListener("click", () => {
      const filter = button.dataset.filter ?? "all";
      const address = filter === "all" ? location.pathname : `${location.pathname}#${filter}`;
      history.replaceState(null, "", address);
      show(filter, true);
    });
  }
  window.addEventListener("hashchange", () => show(location.hash.slice(1), true));

  wall.classList.add("is-masonry");
  filters.hidden = false;
  show(location.hash.slice(1), false);

  new ResizeObserver(() => {
    if (wall.clientWidth !== lastWidth) schedule();
  }).observe(wall);
  // Card heights settle once the web fonts arrive.
  void document.fonts.ready.then(schedule);
}

/**
 * Notes show on hover and focus by CSS alone. With a touch screen there's no
 * hover, so a tap on the i opens its note instead of following its link, and
 * the link inside the note goes on to the pricing page. Escape hides an open
 * note, hovered or not, until the pointer or focus leaves it.
 */
function startNotes(): void {
  const notes = [...document.querySelectorAll<HTMLElement>("[data-info]")];
  const touch = matchMedia("(hover: none)");
  const close = (except?: HTMLElement) => {
    for (const note of notes) if (note !== except) note.classList.remove("is-open");
  };
  for (const note of notes) {
    const button = note.querySelector<HTMLElement>(".info-button");
    button?.addEventListener("click", (event) => {
      if (!touch.matches && button instanceof HTMLAnchorElement) return;
      event.preventDefault();
      const open = !note.classList.contains("is-open");
      close(note);
      note.classList.toggle("is-open", open);
      note.classList.remove("is-dismissed");
    });
    note.addEventListener("pointerleave", () => note.classList.remove("is-dismissed"));
    note.addEventListener("focusout", () => note.classList.remove("is-dismissed"));
  }
  document.addEventListener("click", (event) => {
    if (!(event.target instanceof Element) || !event.target.closest("[data-info]")) close();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    for (const note of notes) {
      if (note.matches(":hover, :focus-within, .is-open")) note.classList.add("is-dismissed");
      note.classList.remove("is-open");
    }
  });
}

const wall = document.querySelector<HTMLElement>("[data-wall]");
const filters = document.querySelector<HTMLElement>("[data-filters]");
const status = document.querySelector<HTMLElement>("[data-status]");
if (wall && filters && status) start(wall, filters, status);
startNotes();

export {};
