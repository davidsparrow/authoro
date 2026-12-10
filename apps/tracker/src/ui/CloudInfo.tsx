// SPDX-License-Identifier: Apache-2.0
import { href } from "./app-state";
import { Supplied } from "./components";

/** What the Authoro registry adds, explained once, quietly. */
export function CloudInfo() {
  return (
    <div class="narrow">
      <p class="small">
        <a href={href()}>← Songs</a>
      </p>
      <h1>Register a song on Authoro</h1>
      <p>
        The tracker keeps your records on your own machine, for free, for good. Everything in it is labelled{" "}
        <Supplied />: it records what you say, and nobody else has checked it.
      </p>
      <div class="card">
        <h2>What the Authoro registry adds</h2>
        <ul>
          <li>A public record of a song at a permanent address, with the Authoro Mark linking to it.</li>
          <li>Co-writers and other contributors can co-sign their part, adding sources to a declaration.</li>
          <li>Companies you work with can report what they hold, shown as "Reported by" them.</li>
          <li>Anyone can check a copy of a file against the record's fingerprints, free.</li>
          <li>Backup and sharing in the cloud.</li>
        </ul>
        <p class="muted small">
          The tracker never sends anything there. When the registry opens, you'll be able to bring a song
          across from a backup, and only you, signed in, can complete the registration.
        </p>
      </div>
      <p>
        <a href="https://authoro.net/" target="_blank" rel="noopener noreferrer">
          authoro.net
        </a>
      </p>
    </div>
  );
}
