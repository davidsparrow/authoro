// SPDX-License-Identifier: Apache-2.0
/**
 * Where something was made, kept or sent: "Mastered with LANDR", "Stored at
 * Dropbox", each with an optional link back. Shown on a song's Links tab and
 * under each material and document. The tracker keeps the words and the
 * link; it never opens or checks the link.
 *
 * Under a material whose file carries its own recording date (an M4A's movie
 * header, a broadcast WAV's bext chunk), the list offers to note it as
 * "Recorded with …" on that date. The person names the device or app and
 * presses Add; nothing is added for them.
 */

import {
  describeSource,
  isOwnerOnly,
  linkHost,
  MAX_SOURCE_NOTE_LENGTH,
  MAX_SOURCE_TOOL_LENGTH,
  MAX_SOURCES,
  SOURCE_ACTION_IDS,
  SOURCE_ACTIONS,
  sourceSchema,
  type Source,
  type SourceAction,
} from "@authoro/core";
import { useEffect, useState } from "preact/hooks";
import type { SourceTarget } from "../db/store";
import { readFileDate, type FileDate } from "../model/file-dates";
import type { Media } from "../model/schema";
import { useAction, useStore } from "./app-state";
import { SelectField, Supplied, TextField } from "./components";
import { formatDate } from "./download";

/** The picker reads "Something else"; a saved source reads "See also". */
const ACTION_OPTIONS = SOURCE_ACTION_IDS.map(
  (action) => [action, action === "other" ? "Something else" : SOURCE_ACTIONS[action].label] as const,
);

const TOOL_EXAMPLES: Record<SourceAction, string> = {
  made: "e.g. Logic Pro, Procreate, Google Docs",
  recorded: "e.g. Voice Memos, Pro Tools, Sunset Studio",
  edited: "e.g. Audacity, Premiere, Lightroom",
  mixed: "e.g. Ableton Live, a mix engineer's name",
  mastered: "e.g. LANDR, eMastered, a mastering engineer",
  licensed: "e.g. BeatStars, Splice, a producer's name",
  distributed: "e.g. DistroKid, TuneCore, CD Baby",
  registered: "e.g. BMI, ASCAP, The MLC, U.S. Copyright Office",
  published: "e.g. Spotify, YouTube, Bandcamp, your website",
  stored: "e.g. Dropbox, Google Drive, my studio drive",
  other: "e.g. a playlist, a press article",
};

/** What to put in the note, and why, for the actions where it matters most. */
const ACTION_HINTS: Partial<Record<SourceAction, { note: string; hint: string }>> = {
  registered: {
    note: "e.g. the song and the recording, and the registration number",
    hint: "Say what it covers: the song, the recording, or both. They're separate works, and often registered separately.",
  },
  published: {
    note: "e.g. stream only, no downloads, remixes off",
    hint: "Say what listeners could do there: stream it, download it, or remix it. That can decide whether a version counts as published.",
  },
};

const DEFAULT_NOTE_EXAMPLE = "e.g. which folder it's in, or which account";

/** The note on a source the person started from the file's own date. */
export const FILE_DATE_NOTE = "Date from the file's own details";

const blank = () => ({ action: "made" as SourceAction, tool: "", url: "", date: "", note: "" });

/** The recording date inside an audio or video file kept in this browser, once it has been read. */
function useFileDate(media: Media | undefined): FileDate | null {
  const { store } = useStore();
  const [found, setFound] = useState<FileDate | null>(null);
  const id = media && /^(audio|video)\//.test(media.mediaType) ? media.id : null;
  useEffect(() => {
    setFound(null);
    if (!id) return;
    let active = true;
    void store
      .blob(id)
      .then((blob) => (blob ? readFileDate(blob) : null))
      .then((date) => {
        if (active) setFound(date);
      });
    return () => {
      active = false;
    };
  }, [id]);
  return found;
}

/** "dropbox.com/s/abc" → "https://dropbox.com/s/abc". A link with its own scheme is left alone. */
function withScheme(url: string): string {
  const trimmed = url.trim();
  return /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

/** The parts a person typed, minus the empty ones, checked against core's rule. */
function parseForm(form: ReturnType<typeof blank>): { source: Source } | { error: string } {
  const result = sourceSchema.safeParse({
    action: form.action,
    tool: form.tool,
    ...(form.url.trim() && { url: withScheme(form.url) }),
    ...(form.date && { date: form.date }),
    ...(form.note.trim() && { note: form.note }),
  });
  return result.success
    ? { source: result.data }
    : { error: result.error.issues[0]?.message ?? "Check this source." };
}

export function SourceList(props: {
  target: SourceTarget;
  sources: Source[];
  /** What the sources are about, for the history: `"Paper Lanterns"`, `Cover art`. */
  about: string;
  /** Under a material or document: no heading, a smaller add button. */
  compact?: boolean;
  /** The material's file, to offer the recording date it carries. */
  media?: Media;
}) {
  const { store } = useStore();
  const action = useAction();
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(blank);
  const [invalid, setInvalid] = useState<string | null>(null);
  const [fromFile, setFromFile] = useState(false);
  const [dateDismissed, setDateDismissed] = useState(false);
  const full = props.sources.length >= MAX_SOURCES;
  const fileDate = useFileDate(props.media);
  const dateNoted =
    fileDate !== null &&
    props.sources.some((source) => source.action === "recorded" && source.date === fileDate.date);
  const offerDate = fileDate !== null && !dateNoted && !dateDismissed && !adding && !full;
  const hint = ACTION_HINTS[form.action];
  const close = () => {
    setForm(blank());
    setAdding(false);
    setFromFile(false);
  };

  const save = (next: Source[], summary: string) =>
    action.run(() => store.setSources(props.target, next, summary));

  return (
    <div class={props.compact ? "sources compact" : "sources"} data-testid="sources">
      {props.compact && props.sources.length > 0 && (
        <div class="row small">
          <span class="muted">Where it came from</span>
          <Supplied />
        </div>
      )}
      {props.sources.length > 0 && (
        <ul class="source-list">
          {props.sources.map((source, index) => (
            <li key={`${index}-${source.action}-${source.tool}`} data-testid="source">
              <div class="source-line">
                <span>
                  <strong>{describeSource(source)}</strong>
                  {source.date && <span class="muted"> · {formatDate(source.date)}</span>}
                  {source.url && (
                    <>
                      {" · "}
                      <a
                        href={source.url}
                        title={source.url}
                        target="_blank"
                        rel="noopener noreferrer nofollow"
                      >
                        {linkHost(source.url)} ↗
                      </a>
                    </>
                  )}
                </span>
                <button
                  type="button"
                  class="small danger no-print"
                  aria-label={`Remove ${describeSource(source)}`}
                  disabled={action.busy}
                  onClick={() =>
                    void save(
                      props.sources.filter((_, other) => other !== index),
                      `Removed "${describeSource(source)}" from ${props.about}`,
                    )
                  }
                >
                  Remove
                </button>
              </div>
              {source.note && <div class="small muted">{source.note}</div>}
            </li>
          ))}
        </ul>
      )}

      {adding ? (
        <form
          class="stack source-form no-print"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            const parsed = parseForm(form);
            if ("error" in parsed) {
              setInvalid(parsed.error);
              return;
            }
            setInvalid(null);
            void save(
              [...props.sources, parsed.source],
              `Added "${describeSource(parsed.source)}" to ${props.about}`,
            ).then((saved) => {
              if (saved) close();
            });
          }}
        >
          <div class="grid-2">
            <SelectField
              label="What happened there"
              name="sourceAction"
              value={form.action}
              onChange={(next) => setForm({ ...form, action: next })}
              options={ACTION_OPTIONS}
            />
            <TextField
              label={fromFile ? "Recorded on or with" : "Tool, platform or company"}
              name="sourceTool"
              value={form.tool}
              onInput={(tool) => setForm({ ...form, tool })}
              placeholder={fromFile ? "e.g. a phone's recorder app" : TOOL_EXAMPLES[form.action]}
              maxLength={MAX_SOURCE_TOOL_LENGTH}
              required
            />
            <TextField
              label="Link back (optional)"
              type="url"
              name="sourceUrl"
              value={form.url}
              onInput={(url) => setForm({ ...form, url })}
              placeholder="https://…"
              maxLength={2000}
            />
            <TextField
              label="Date (optional)"
              type="date"
              name="sourceDate"
              value={form.date}
              onInput={(date) => setForm({ ...form, date })}
            />
          </div>
          <TextField
            label="Note (optional)"
            name="sourceNote"
            value={form.note}
            onInput={(note) => setForm({ ...form, note })}
            placeholder={hint?.note ?? DEFAULT_NOTE_EXAMPLE}
            maxLength={MAX_SOURCE_NOTE_LENGTH}
          />
          {hint && <p class="small muted">{hint.hint}</p>}
          {isOwnerOnly({ action: form.action }) && (
            <p class="small muted">
              Storage links stay with you. Share links often open a folder for anyone who has them, so if this
              song ever goes to the Authoro registry, a "Stored at" link won't be on the public record.
            </p>
          )}
          <div class="row">
            <button type="submit" class="primary" disabled={action.busy}>
              Add
            </button>
            <button
              type="button"
              onClick={() => {
                close();
                setInvalid(null);
              }}
            >
              Cancel
            </button>
          </div>
          {(invalid ?? action.error) && <p class="error-text">{invalid ?? action.error}</p>}
        </form>
      ) : null}
      {offerDate && (
        <div class="file-date no-print" data-testid="file-date">
          <p class="small">
            This file's own details give <strong>{formatDate(fileDate.date)}</strong> as its recording date.
            Check it against the device it was made on: it can be a day out.
          </p>
          <div class="row">
            <button
              type="button"
              class="small"
              onClick={() => {
                setForm({ action: "recorded", tool: "", url: "", date: fileDate.date, note: FILE_DATE_NOTE });
                setFromFile(true);
                setAdding(true);
              }}
            >
              Note this date
            </button>
            <button type="button" class="small" onClick={() => setDateDismissed(true)}>
              Not now
            </button>
          </div>
        </div>
      )}
      {adding ? null : full ? (
        <p class="small muted">That's the most one item can hold ({MAX_SOURCES}).</p>
      ) : (
        <div class="row no-print">
          <button type="button" class={props.compact ? "small" : ""} onClick={() => setAdding(true)}>
            {props.compact ? "+ Where it came from" : "+ Add a link"}
          </button>
        </div>
      )}
      {!adding && action.error && <p class="error-text">{action.error}</p>}
    </div>
  );
}
