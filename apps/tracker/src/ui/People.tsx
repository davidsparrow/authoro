// SPDX-License-Identifier: Apache-2.0
import { useState } from "preact/hooks";
import { personName } from "../db/store";
import type { Person } from "../model/schema";
import { href, navigate, useAction, useResettable, useStore } from "./app-state";
import { TextArea, TextField } from "./components";

export function PeopleList() {
  const { store, data } = useStore();
  const action = useAction();
  const [name, setName] = useState("");
  const people = [...data.people].sort((a, b) => personName(a).localeCompare(personName(b)));
  return (
    <div class="narrow">
      <h1>People</h1>
      <p class="muted">
        Everyone you work with. Details you enter here fill in every song and split sheet they're on.
      </p>
      <div class="card">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Society</th>
              <th>Songs</th>
            </tr>
          </thead>
          <tbody>
            {people.map((person) => (
              <tr key={person.id}>
                <td>
                  <a href={href("people", person.id)}>{personName(person)}</a>
                  {person.id === data.profile?.selfPersonId && <span class="muted small"> (you)</span>}
                </td>
                <td>{person.society || person.neighbouringSociety || "—"}</td>
                <td>{store.usesOf(person.id).filter((use) => use !== "you" && use !== "a client").length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <form
        class="card row"
        style={{ alignItems: "flex-end" }}
        onSubmit={(event) => {
          event.preventDefault();
          if (!name.trim()) return;
          void action.run(async () => {
            const person = await store.savePerson(store.newPerson(name.trim()));
            setName("");
            navigate("people", person.id);
          });
        }}
      >
        <div style={{ flex: 1 }}>
          <TextField
            label="Add someone"
            name="newPerson"
            value={name}
            onInput={setName}
            placeholder="Legal name"
            maxLength={160}
          />
        </div>
        <button type="submit" disabled={!name.trim()}>
          Add
        </button>
      </form>
      {action.error && <p class="error-text">{action.error}</p>}
    </div>
  );
}

const FIELDS: [keyof Person, string, number][] = [
  ["legalName", "Legal name", 160],
  ["stageName", "Stage name", 160],
  ["email", "Email", 200],
  ["phone", "Phone", 60],
  ["society", "Performing rights society", 120],
  ["ipi", "IPI number", 20],
  ["publisher", "Publisher", 160],
  ["neighbouringSociety", "Neighbouring-rights society", 120],
];

export function PersonPage({ personId }: { personId: string }) {
  const { store } = useStore();
  const action = useAction();
  const person = store.person(personId);
  const [form, setForm] = useResettable<Person | undefined>(
    () => store.person(personId),
    `${personId}:${person?.updatedAt}`,
  );
  if (!person || !form) {
    return (
      <div class="narrow">
        <h1>Person not found</h1>
        <a href={href("people")}>Back to people</a>
      </div>
    );
  }
  const uses = store.usesOf(person.id);
  return (
    <div class="narrow">
      <p class="small">
        <a href={href("people")}>← People</a>
      </p>
      <h1>{personName(person)}</h1>
      <form
        class="card stack"
        onSubmit={(event) => {
          event.preventDefault();
          if (!form.legalName.trim()) return;
          void action.run(() => store.savePerson({ ...form, legalName: form.legalName.trim() }));
        }}
      >
        <div class="grid-2">
          {FIELDS.map(([key, label, max]) => (
            <TextField
              key={key}
              label={label}
              name={key}
              type={key === "email" ? "email" : key === "phone" ? "tel" : "text"}
              value={String(form[key] ?? "")}
              maxLength={max}
              onInput={(value) => setForm({ ...form, [key]: value })}
            />
          ))}
        </div>
        <TextArea
          label="Notes"
          name="notes"
          rows={3}
          maxLength={2000}
          value={form.notes}
          onInput={(notes) => setForm({ ...form, notes })}
        />
        <div class="row">
          <button type="submit" class="primary" disabled={action.busy}>
            Save
          </button>
          {uses.length === 0 && (
            <button
              type="button"
              class="danger"
              onClick={() =>
                void action.run(async () => {
                  await store.deletePerson(person.id);
                  navigate("people");
                })
              }
            >
              Remove
            </button>
          )}
        </div>
        {action.error && <p class="error-text">{action.error}</p>}
      </form>
      {uses.length > 0 && <p class="muted small">On: {uses.join(", ")}</p>}
    </div>
  );
}
