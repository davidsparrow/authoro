// SPDX-License-Identifier: Apache-2.0
import { abbreviateHash } from "@authoro/core";
import type { ComponentChildren } from "preact";
import { useEffect, useId, useRef, useState } from "preact/hooks";
import { SEAL_PATHS, SEAL_VIEWBOX } from "../brand";
import { personName, prepareFile, type PreparedFile } from "../db/store";
import { AUTHOR_SUPPLIED, stampView, type StampView } from "../model/aspects";
import type { AspectId, Contributor, Media, Person, Song } from "../model/schema";
import { drawingFor, stampSvg } from "../stamps/render";
import { useStore } from "./app-state";
import { formatBytes } from "./download";

export function Seal({ size = 26 }: { size?: number }) {
  return (
    <svg viewBox={SEAL_VIEWBOX} width={size} height={size} aria-hidden="true">
      {SEAL_PATHS.map((d) => (
        <path key={d} d={d} fill="currentColor" />
      ))}
    </svg>
  );
}

export function Supplied() {
  return <span class="supplied">{AUTHOR_SUPPLIED}</span>;
}

/**
 * Marks a field that must be filled in. Until it is, the field has an amber
 * outline and an amber "Required" tag; once filled, both calm down, and so
 * does the green focus ring. The input's own required attribute is what a
 * screen reader announces, so the tag is hidden from it.
 */
function RequiredTag(props: { solo?: boolean }) {
  return (
    <span class={props.solo ? "req solo" : "req"} aria-hidden="true">
      Required
    </span>
  );
}

function requiredClass(base: string | undefined, required: boolean | undefined, empty: boolean) {
  if (!required) return base;
  return [base, "required", empty ? "is-empty" : "is-filled"].filter(Boolean).join(" ");
}

export function TextField(props: {
  label: string;
  value: string;
  onInput: (value: string) => void;
  type?: "text" | "email" | "tel" | "date" | "url";
  placeholder?: string;
  hint?: string;
  required?: boolean;
  autoFocus?: boolean;
  maxLength?: number;
  name?: string;
}) {
  return (
    <label class={requiredClass("field", props.required, props.value.trim() === "")}>
      <span>
        {props.label}
        {props.required && <RequiredTag />}
      </span>
      <input
        // Preact narrows input attributes by type; every type here takes a text value.
        type={(props.type ?? "text") as "text"}
        name={props.name}
        value={props.value}
        placeholder={props.placeholder}
        required={props.required}
        autoFocus={props.autoFocus}
        maxLength={props.maxLength ?? 200}
        onInput={(event) => props.onInput((event.target as HTMLInputElement).value)}
      />
      {props.hint && <small class="muted small">{props.hint}</small>}
    </label>
  );
}

export function TextArea(props: {
  label: string;
  value: string;
  onInput: (value: string) => void;
  placeholder?: string;
  rows?: number;
  maxLength?: number;
  name?: string;
  required?: boolean;
}) {
  return (
    <label class={requiredClass("field", props.required, props.value.trim() === "")}>
      <span>
        {props.label}
        {props.required && <RequiredTag />}
      </span>
      <textarea
        name={props.name}
        required={props.required}
        value={props.value}
        rows={props.rows ?? 6}
        maxLength={props.maxLength ?? 50_000}
        placeholder={props.placeholder}
        onInput={(event) => props.onInput((event.target as HTMLTextAreaElement).value)}
      />
    </label>
  );
}

export function SelectField<T extends string>(props: {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
  name?: string;
}) {
  return (
    <label class="field">
      <span>{props.label}</span>
      <select
        name={props.name}
        value={props.value}
        onChange={(event) => props.onChange((event.target as HTMLSelectElement).value as T)}
      >
        {props.options.map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Choices<T extends string>(props: {
  legend?: string;
  name: string;
  value: T | null;
  options: readonly { value: T; label: string; hint?: string }[];
  onChange: (value: T) => void;
  inline?: boolean;
  required?: boolean;
}) {
  return (
    <fieldset class={requiredClass(undefined, props.required, props.value === null)}>
      {props.legend ? (
        <legend>
          {props.legend}
          {props.required && <RequiredTag />}
        </legend>
      ) : (
        props.required && <RequiredTag solo />
      )}
      <div class={props.inline ? "choices inline" : "choices"}>
        {props.options.map((option) => (
          <label class="choice" key={option.value}>
            <input
              type="radio"
              name={props.name}
              value={option.value}
              required={props.required}
              checked={props.value === option.value}
              onChange={() => props.onChange(option.value)}
            />
            <span>
              {option.label}
              {option.hint && <small>{option.hint}</small>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Checks<T extends string>(props: {
  legend?: string;
  name: string;
  values: readonly T[];
  options: readonly { value: T; label: string }[];
  onChange: (values: T[]) => void;
  inline?: boolean;
  required?: boolean;
}) {
  return (
    <fieldset class={requiredClass(undefined, props.required, props.values.length === 0)}>
      {props.legend ? (
        <legend>
          {props.legend}
          {props.required && <RequiredTag />}
        </legend>
      ) : (
        props.required && <RequiredTag solo />
      )}
      <div class={props.inline ? "choices inline" : "choices"}>
        {props.options.map((option) => (
          <label class="choice" key={option.value}>
            <input
              type="checkbox"
              name={props.name}
              value={option.value}
              checked={props.values.includes(option.value)}
              onChange={(event) => {
                const checked = (event.target as HTMLInputElement).checked;
                props.onChange(
                  checked
                    ? [...props.values, option.value]
                    : props.values.filter((value) => value !== option.value),
                );
              }}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** A file picker that fingerprints the chosen file on this device. */
export function FilePicker(props: {
  label: string;
  accept?: string;
  onPicked: (file: PreparedFile) => void;
  name?: string;
}) {
  const [busy, setBusy] = useState(false);
  const id = useId();
  return (
    <label class="field" for={id}>
      <span>{props.label}</span>
      <input
        id={id}
        type="file"
        name={props.name}
        accept={props.accept}
        disabled={busy}
        onChange={async (event) => {
          const input = event.target as HTMLInputElement;
          const file = input.files?.[0];
          if (!file) return;
          setBusy(true);
          try {
            props.onPicked(await prepareFile(file));
          } finally {
            setBusy(false);
            input.value = "";
          }
        }}
      />
      {busy && <small class="muted small">Fingerprinting on this device…</small>}
    </label>
  );
}

export function Fingerprint({ media }: { media: Pick<Media, "contentHash" | "byteLength" | "name"> }) {
  return media.contentHash ? (
    <span class="hash" title={media.contentHash}>
      {abbreviateHash(media.contentHash, 10, 6)} · {formatBytes(media.byteLength)}
    </span>
  ) : (
    <span class="hash">Not fingerprinted (over 100 MB) · {formatBytes(media.byteLength)}</span>
  );
}

/** Shows an attached file from this browser's storage: player, picture or download link. */
export function MediaPreview({ media }: { media: Media }) {
  const { store } = useStore();
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    void store.blob(media.id).then((blob) => {
      if (!active || !blob) return;
      objectUrl = URL.createObjectURL(blob.type ? blob : new Blob([blob], { type: media.mediaType }));
      setUrl(objectUrl);
    });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [media.id]);
  if (!url) return <span class="muted small">Loading {media.name}…</span>;
  const type = media.mediaType;
  return (
    <div class="stack">
      {type.startsWith("audio/") && <audio controls preload="metadata" src={url} />}
      {type.startsWith("image/") && <img src={url} alt={media.name} />}
      {type.startsWith("video/") && <video controls preload="metadata" src={url} />}
      <div class="row small">
        <a href={url} download={media.name}>
          {media.name}
        </a>
        <Fingerprint media={media} />
      </div>
    </div>
  );
}

export function Confirm(props: {
  open: boolean;
  title: string;
  children: ComponentChildren;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  confirmDisabled?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (props.open && !dialog.open) dialog.showModal();
    if (!props.open && dialog.open) dialog.close();
  }, [props.open]);
  return (
    <dialog ref={ref} onCancel={props.onCancel} aria-labelledby="confirm-title">
      <h3 id="confirm-title">{props.title}</h3>
      <div class="stack">{props.children}</div>
      <div class="step-actions">
        <button type="button" onClick={props.onCancel}>
          Cancel
        </button>
        <button
          type="button"
          class={props.danger ? "danger" : "primary"}
          disabled={props.confirmDisabled}
          onClick={props.onConfirm}
        >
          {props.confirmLabel}
        </button>
      </div>
    </dialog>
  );
}

export function Stamp({ view, size = 72 }: { view: StampView; size?: number }) {
  return (
    <div class="stamp" data-aspect={view.aspect.id} data-fill={view.fill}>
      <div class="tile" dangerouslySetInnerHTML={{ __html: stampSvg(drawingFor(view), size) }} />
      <div class="caption">{view.caption}</div>
      <div class="declared">{view.declarationLabel}</div>
      <div class="declared">{view.sourceCaption}</div>
    </div>
  );
}

export function StampRow(props: {
  song: Song;
  aspects: AspectId[];
  contributors: Contributor[];
  size?: number;
}) {
  if (props.aspects.length === 0) return null;
  return (
    <div class="stamp-row" aria-label="Aspect stamps">
      {props.aspects.map((aspect) => (
        <Stamp key={aspect} view={stampView(props.song, aspect, props.contributors)} size={props.size} />
      ))}
    </div>
  );
}

export function MiniStamps(props: { song: Song; aspects: AspectId[]; contributors: Contributor[] }) {
  return (
    <div class="mini-stamps" aria-hidden="true">
      {props.aspects.map((aspect) => (
        <span
          key={aspect}
          dangerouslySetInnerHTML={{
            __html: stampSvg(drawingFor(stampView(props.song, aspect, props.contributors)), 22),
          }}
        />
      ))}
    </div>
  );
}

/** Pick someone from the directory, or type a new name. */
export function PersonPicker(props: {
  label: string;
  people: Person[];
  exclude?: string[];
  onPick: (choice: { personId: string } | { newName: string }) => void;
  buttonLabel?: string;
}) {
  const [value, setValue] = useState("");
  const [name, setName] = useState("");
  const options = props.people.filter((person) => !props.exclude?.includes(person.id));
  return (
    <div class="row" style={{ alignItems: "flex-end" }}>
      {options.length > 0 && (
        <label class="field" style={{ flex: 1, minWidth: "180px" }}>
          <span>{props.label}</span>
          <select value={value} onChange={(event) => setValue((event.target as HTMLSelectElement).value)}>
            <option value="">Someone new…</option>
            {options.map((person) => (
              <option key={person.id} value={person.id}>
                {personName(person)}
              </option>
            ))}
          </select>
        </label>
      )}
      {value === "" && (
        <label class="field" style={{ flex: 1, minWidth: "180px" }}>
          <span>{options.length > 0 ? "Name" : props.label}</span>
          <input
            type="text"
            value={name}
            maxLength={160}
            placeholder="Legal or stage name"
            onInput={(event) => setName((event.target as HTMLInputElement).value)}
          />
        </label>
      )}
      <button
        type="button"
        disabled={value === "" && name.trim() === ""}
        onClick={() => {
          if (value) props.onPick({ personId: value });
          else props.onPick({ newName: name.trim() });
          setValue("");
          setName("");
        }}
      >
        {props.buttonLabel ?? "Add"}
      </button>
    </div>
  );
}
