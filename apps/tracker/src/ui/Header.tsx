// SPDX-License-Identifier: Apache-2.0
/**
 * The header: the website's own (apps/site/src/components/Header.astro), with
 * the tracker's name and version beside Authoro's. The right side has the
 * tracker's pages, Backup Now with its badge, and the website's menu. Narrow
 * windows move the tracker's pages into the menu.
 */

import { APP_VERSION } from "../model/backup";
import { backupState, type BackupState } from "../model/backup-state";
import { href, useStore } from "./app-state";
import { runsStandalone } from "./browser";
import { Seal } from "./components";
import { BackupButton, backupLabel } from "./DataPanel";

const SITE_URL = "https://authoro.net";

/** The website's menu (Header.astro). Full addresses, because a downloaded tracker has no site beside it. */
const SITE_LINKS = [
  { href: `${SITE_URL}/works-tracker/`, label: "Works Tracker" },
  { href: `${SITE_URL}/resources/`, label: "Resources" },
  { href: `${SITE_URL}/paperwork/`, label: "Paperwork" },
  { href: `${SITE_URL}/blog/`, label: "Blog" },
  { href: `${SITE_URL}/cloud/`, label: "Authoro-Cloud" },
  { href: `${SITE_URL}/contact/`, label: "Contact" },
  { href: "https://github.com/davidsparrow/authoro", label: "GitHub" },
];

const PAGES = [
  { parts: [], label: "Songs", routes: ["", "song"] },
  { parts: ["people"], label: "People", routes: ["people"] },
  { parts: ["data"], label: "Your data", routes: ["data"] },
];

const MENU_ID = "site-menu";

function closeMenu() {
  document.getElementById(MENU_ID)?.hidePopover?.();
}

/** Orange until everything is in a backup, then a green calendar page with the day of the last one. */
function BackupBadge({ state }: { state: BackupState }) {
  if (state.kind !== "current" || !state.at) {
    return (
      <svg class="backup-badge" data-state={state.kind} viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M12 3.2 22 20.4H2z"
          fill="var(--orange)"
          stroke="var(--orange)"
          stroke-width="2.6"
          stroke-linejoin="round"
        />
        <path d="M12 9.2v5.2" stroke="var(--orange-ink)" stroke-width="2.5" stroke-linecap="round" />
        <circle cx="12" cy="17.9" r="1.45" fill="var(--orange-ink)" />
      </svg>
    );
  }
  return (
    <svg class="backup-badge" data-state="current" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M7.5 1.6v4M16.5 1.6v4"
        stroke="var(--accent-bright)"
        stroke-width="2.4"
        stroke-linecap="round"
      />
      <rect x="1.8" y="3.6" width="20.4" height="19" rx="3.6" fill="var(--accent-bright)" />
      <path d="M4 8.2h16" stroke="var(--accent-ink)" stroke-width="1.3" />
      <text x="12" y="19.4" text-anchor="middle" font-size="11.5" font-weight="600" fill="var(--accent-ink)">
        {new Date(state.at).getDate()}
      </text>
    </svg>
  );
}

function Backup() {
  const { data } = useStore();
  const state = backupState(data);
  return (
    <span class="backup">
      <BackupButton label="Backup Now" describedBy="backup-tip" />
      <BackupBadge state={state} />
      <span class="backup-tip" id="backup-tip" role="tooltip" data-testid="backup-status">
        {backupLabel(state)}
      </span>
    </span>
  );
}

export function Header({ route }: { route: string[] }) {
  const { data } = useStore();
  const current = route[0] ?? "";
  // From a downloaded file or an installed app, the website opens beside the
  // tracker: going there in its place would leave no way back.
  const beside =
    window.location.protocol === "file:" || runsStandalone() ? { target: "_blank", rel: "noopener" } : {};
  const pages = () =>
    PAGES.map((page) => (
      <a
        key={page.label}
        href={href(...page.parts)}
        aria-current={page.routes.includes(current) ? "page" : undefined}
        onClick={closeMenu}
      >
        {page.label}
      </a>
    ));
  return (
    <header class="topbar">
      <div class="bar">
        <div class="brand">
          <a class="brand-home" href={`${SITE_URL}/`} aria-label="Authoro, home" {...beside}>
            <Seal size={28} />
            <span class="brand-name">Authoro</span>
          </a>
          <a class="brand-app" href={href()} aria-label={`Works Tracker v${APP_VERSION}, your songs`}>
            <span class="brand-dot">•</span> Works Tracker <span class="version">v{APP_VERSION}</span>
          </a>
        </div>
        <div class="ends">
          {data.profile && (
            <>
              <nav class="pages" aria-label="Main">
                {pages()}
              </nav>
              <Backup />
            </>
          )}
          <button class="round menu-button" type="button" popovertarget={MENU_ID} aria-label="Menu">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path
                d="M4 7h16M4 12h16M4 17h16"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
              />
            </svg>
          </button>
        </div>
      </div>
      <nav class="menu" id={MENU_ID} popover="auto" aria-label="Authoro">
        <button
          class="round menu-close"
          type="button"
          popovertarget={MENU_ID}
          popovertargetaction="hide"
          aria-label="Close the menu"
        >
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path
              d="M6 6l12 12M18 6L6 18"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
            />
          </svg>
        </button>
        {data.profile && <div class="menu-pages">{pages()}</div>}
        {SITE_LINKS.map((link) => (
          <a key={link.href} href={link.href} {...beside}>
            {link.label}
          </a>
        ))}
      </nav>
    </header>
  );
}
