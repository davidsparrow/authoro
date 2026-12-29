// SPDX-License-Identifier: Apache-2.0
/** The SplitMark on the tracker's screens: the mark itself, and the card where a song's levels and ticks are set. */
import {
  describeSplitMark,
  drawingFor,
  PART_IDS,
  plateRadius,
  splitMarkContent,
  type Drawing,
  type SplitMark as Mark,
} from "@authoro/splitmark";
import { AI_LEVELS } from "@authoro/core";
import { useId } from "preact/hooks";
import { personName } from "../db/store";
import { earlierAnswers, type EarlierAnswer } from "../model/earlier-answers";
import type { Contributor, PartId, Song } from "../model/schema";
import { columnStatus, describeColumn } from "../model/shares";
import {
  LEVEL_CHOICES,
  levelQuestion,
  markFor,
  NOT_DECLARED,
  PART_LABELS,
  RIGHTS,
  RIGHTS_COLUMNS,
  type LevelChoice,
} from "../model/splitmark";
import { href, useAction, useSaved, useStore } from "./app-state";
import { Supplied } from "./components";
import { formatDate } from "./download";
import { SavePicture } from "./SavePicture";

/** The mark in the page's own ink. The plate's colour comes from the CSS. */
export function SplitMark(props: { mark: Mark; size: number; drawing?: Drawing; decorative?: boolean }) {
  const id = `m${useId().replace(/[^A-Za-z0-9]/g, "")}`;
  const drawing = props.drawing ?? drawingFor(props.size);
  const label = describeSplitMark(props.mark);
  return (
    <svg
      class="splitmark"
      data-testid="splitmark"
      viewBox="0 0 240 240"
      width={props.size}
      height={props.size}
      {...(props.decorative ? { "aria-hidden": "true" } : { role: "img", "aria-label": label })}
    >
      <rect class="plate" width="240" height="240" rx={plateRadius(drawing)} />
      <g
        dangerouslySetInnerHTML={{
          __html: splitMarkContent(props.mark, { id, drawing, seal: props.size >= 100 ? 0.15 : 0 }),
        }}
      />
    </svg>
  );
}

/** An answer from before SplitMark, word for word, with who gave it and when. */
function Earlier({ answer }: { answer: EarlierAnswer }) {
  const { store } = useStore();
  return (
    <div class="earlier small muted" data-testid={`earlier-${answer.aspect}`}>
      Earlier answer for {answer.part}: “{answer.label}”. Declared by{" "}
      {personName(store.person(answer.declaredBy))} on {formatDate(answer.declaredAt)}.
    </div>
  );
}

function PartRow(props: {
  song: Song;
  part: PartId;
  earlier: EarlierAnswer[];
  onPick: (level: LevelChoice) => Promise<unknown>;
}) {
  const { store } = useStore();
  const declared = props.song.levels[props.part];
  const [choice, pick] = useSaved<LevelChoice>(declared?.level ?? NOT_DECLARED, props.onPick);
  return (
    <div class="mark-row" data-testid={`part-${props.part}`} data-level={declared?.level ?? NOT_DECLARED}>
      <label>
        <span aria-hidden="true">{PART_LABELS[props.part]}</span>
        <span class="sr-only">{levelQuestion(props.part)}</span>
        <select
          name={`level-${props.part}`}
          value={choice}
          onChange={(event) => pick((event.target as HTMLSelectElement).value as LevelChoice)}
        >
          <option value={NOT_DECLARED}>{props.earlier.length ? "Pick a level" : "Not declared"}</option>
          {LEVEL_CHOICES.filter((choice) => choice.value !== NOT_DECLARED).map((choice) => (
            <option key={choice.value} value={choice.value}>
              {choice.label}
            </option>
          ))}
        </select>
      </label>
      {declared && (
        <div class="small muted">
          Declared by {personName(store.person(declared.declaredBy))} on {formatDate(declared.declaredAt)}
        </div>
      )}
      {props.earlier.map((answer) => (
        <Earlier key={answer.aspect} answer={answer} />
      ))}
    </div>
  );
}

function RightsRow(props: {
  song: Song;
  column: (typeof RIGHTS_COLUMNS)[number];
  contributors: Contributor[];
  onTick: (agreed: boolean) => Promise<unknown>;
}) {
  const { store } = useStore();
  const { song, column } = props;
  const status = columnStatus(props.contributors.map((contributor) => contributor[column]));
  const agreement = song.agreed[column];
  const [ticked, tick] = useSaved(agreement !== null && status.complete, props.onTick);
  const sharing = props.contributors.filter((contributor) => contributor[column]).length;
  return (
    <div class="mark-row" data-testid={`rights-${RIGHTS[column].strip}`}>
      <div class="mark-row-head">
        <strong>
          {RIGHTS[column].label} {RIGHTS[column].symbol}
        </strong>
        <span class="small muted">
          {status.complete
            ? `${sharing} ${sharing === 1 ? "person" : "people"} · ${describeColumn(status)}`
            : describeColumn(status)}{" "}
          · <a href={href("song", song.id, "people")}>{status.complete ? "Change" : "Enter"} the shares</a>
        </span>
      </div>
      <label class="choice tick">
        <input
          type="checkbox"
          name={`agreed-${RIGHTS[column].strip}`}
          checked={ticked}
          disabled={!status.complete}
          onChange={(event) => tick((event.target as HTMLInputElement).checked)}
        />
        <span>
          Everyone who needs to agree has agreed
          {!status.complete && (
            <small>You can tick this once the shares total 100.00, with none blank.</small>
          )}
          {status.complete && agreement && (
            <small>
              Ticked by {personName(store.person(agreement.declaredBy))} on {formatDate(agreement.declaredAt)}
              . It clears if the shares or the people change.
            </small>
          )}
        </span>
      </label>
    </div>
  );
}

/** Where a song's SplitMark is made: the mark, a level for each part, and a tick for each kind of share. */
export function SplitMarkCard({ song }: { song: Song }) {
  const { store } = useStore();
  const action = useAction();
  const contributors = store.contributorsOf(song.id);
  const earlier = earlierAnswers(song);
  const waiting = earlier.some((answer) => !answer.replaced);
  return (
    <div class="card" data-testid="splitmark-card">
      <h2>SplitMark</h2>
      <p class="muted small">
        What you say about how this song was made, and who shares it. A solid strip is the artist. Fine lines
        are AI. A dotted outline isn't stated yet. All of it is <Supplied />.
      </p>
      {waiting && (
        <p class="notice" data-testid="pick-levels">
          You answered some of this before there were levels. Your answers are kept below, word for word. They
          don't say how much, so pick a level for each part to fill in its strip.
        </p>
      )}
      <div class="mark-edit">
        <SplitMark mark={markFor(song, contributors)} size={260} />
        <div>
          {PART_IDS.map((part) => (
            <PartRow
              key={part}
              song={song}
              part={part}
              earlier={earlier.filter((answer) => answer.covers.includes(part))}
              onPick={(choice) =>
                action.run(() => store.declareLevel(song.id, part, choice === NOT_DECLARED ? null : choice))
              }
            />
          ))}
          {RIGHTS_COLUMNS.map((column) => (
            <RightsRow
              key={column}
              song={song}
              column={column}
              contributors={contributors}
              onTick={(agreed) => action.run(() => store.setAgreed(song.id, column, agreed))}
            />
          ))}
          <p class="small muted">
            Leave a part you can't speak for as not declared. Authoro doesn't measure or check any of this.
          </p>
        </div>
      </div>
      {action.error && <p class="error-text">{action.error}</p>}
      <SavePicture song={song} contributors={contributors} />
    </div>
  );
}

/** The mark with its words beside it, for the split sheet. */
export function SplitMarkSummary({ song, contributors }: { song: Song; contributors: Contributor[] }) {
  const { store } = useStore();
  const mark = markFor(song, contributors);
  const by = (declared: { declaredBy: string; declaredAt: string }) =>
    `${personName(store.person(declared.declaredBy))}, ${formatDate(declared.declaredAt)}`;
  return (
    <div class="mark-summary">
      <SplitMark mark={mark} size={170} />
      <table>
        <tbody>
          {PART_IDS.map((part) => {
            const declared = song.levels[part];
            const earlier = earlierAnswers(song).filter(
              (answer) => !declared && answer.covers.includes(part),
            );
            return (
              <tr key={part}>
                <th scope="row">{PART_LABELS[part]}</th>
                <td>
                  {declared
                    ? `${AI_LEVELS[declared.level].declaration} (${by(declared)})`
                    : earlier.length === 0
                      ? "Not declared"
                      : null}
                  {earlier.map((answer) => (
                    <Earlier key={answer.aspect} answer={answer} />
                  ))}
                </td>
              </tr>
            );
          })}
          {RIGHTS_COLUMNS.map((column) => {
            const { label, symbol, strip } = RIGHTS[column];
            const agreement = song.agreed[column];
            const people = mark[strip]?.shares.filter((share) => share > 0).length;
            return (
              <tr key={column}>
                <th scope="row">
                  {label} {symbol}
                </th>
                <td>
                  {!people
                    ? "Shares not complete"
                    : `Shared by ${people} ${people === 1 ? "person" : "people"}. ${
                        agreement
                          ? `Everyone who needs to agree has agreed, says ${by(agreement)}`
                          : "Not marked as agreed yet"
                      }`}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
