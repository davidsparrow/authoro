// SPDX-License-Identifier: Apache-2.0
import { useState } from "preact/hooks";
import { CAPACITY_LABELS, LENSES } from "../model/lenses";
import { CAPACITIES, type Capacity, type LensId } from "../model/schema";
import { navigate, useAction, useStore } from "./app-state";
import { CoffeeStrip } from "./CoffeeStrip";
import { Choices, Seal, TextField } from "./components";
import { ImportBackup } from "./ImportBackup";
import { StorageNote } from "./DataPanel";

export function Welcome() {
  return (
    <div class="narrow" style={{ textAlign: "center", paddingTop: "2rem" }}>
      <div style={{ color: "var(--text)" }}>
        <Seal size={64} />
      </div>
      <h1 style={{ marginTop: "1rem" }}>Authoro Works Tracker</h1>
      <p class="muted">
        Keep your songs, versions, splits, media and paperwork on your own machine. Nothing you add is sent
        anywhere.
      </p>
      <div class="card" style={{ textAlign: "left", marginTop: "2rem" }}>
        <h2>Have a backup?</h2>
        <p class="muted">Bring your songs back from an Authoro backup file.</p>
        <ImportBackup label="Import a backup" primary />
      </div>
      <div class="card" style={{ textAlign: "left" }}>
        <h2>Starting fresh?</h2>
        <p class="muted">Three quick questions, then your first song.</p>
        <a class="button" href="#/setup" data-testid="start-fresh">
          Set up the tracker
        </a>
      </div>
      <StorageNote />
    </div>
  );
}

export function Setup() {
  const { store } = useStore();
  const action = useAction();
  const [displayName, setDisplayName] = useState("");
  const [mode, setMode] = useState<"self" | "representative" | null>(null);
  const [lens, setLens] = useState<LensId | null>(null);
  const [capacity, setCapacity] = useState<Capacity | null>(null);
  const [company, setCompany] = useState("");
  const ready =
    displayName.trim() !== "" && mode !== null && (mode === "self" ? lens !== null : capacity !== null);

  return (
    <div class="narrow">
      <CoffeeStrip phase={-1} />
      <h1>Set up the tracker</h1>
      <p class="muted">You only do this once. You can change it later under Your data.</p>
      <form
        class="stack"
        onSubmit={(event) => {
          event.preventDefault();
          if (!ready) return;
          void action.run(async () => {
            await store.setup({
              displayName: displayName.trim(),
              mode: mode!,
              lens: lens ?? "songwriter",
              capacity: capacity ?? undefined,
              company: company.trim(),
            });
            navigate("new");
          });
        }}
      >
        <div class="card">
          <h3>1. What name should your records show?</h3>
          <TextField
            label="Your name"
            name="displayName"
            required
            value={displayName}
            onInput={setDisplayName}
            hint="Your legal or professional name. It appears on split sheets as the person who supplied the information."
            maxLength={120}
            autoFocus
          />
        </div>
        <div class="card">
          <h3>2. Is this for you, or for someone you represent?</h3>
          <Choices
            name="mode"
            required
            value={mode}
            onChange={setMode}
            options={[
              { value: "self", label: "For me", hint: "I keep records of my own songs." },
              {
                value: "representative",
                label: "For someone I represent",
                hint: "I'm a manager, publisher or label collecting for artists or writers.",
              },
            ]}
          />
        </div>
        {mode && (
          <div class="card">
            <h3>3. What do you do most?</h3>
            {mode === "self" ? (
              <Choices
                name="lens"
                required
                value={lens}
                onChange={setLens}
                options={(Object.keys(LENSES) as LensId[]).map((value) => ({
                  value,
                  label: LENSES[value].label,
                  hint: LENSES[value].part,
                }))}
              />
            ) : (
              <div class="stack">
                <Choices
                  name="capacity"
                  required
                  value={capacity}
                  onChange={setCapacity}
                  options={CAPACITIES.map((value) => ({ value, label: CAPACITY_LABELS[value] }))}
                />
                <TextField
                  label="Company (optional)"
                  name="company"
                  value={company}
                  onInput={setCompany}
                  maxLength={160}
                />
              </div>
            )}
          </div>
        )}
        {action.error && <p class="error-text">{action.error}</p>}
        <div class="step-actions">
          <a class="button" href="#/">
            Back
          </a>
          <button type="submit" class="primary" disabled={!ready || action.busy}>
            Continue to your first song
          </button>
        </div>
      </form>
    </div>
  );
}
