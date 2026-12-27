// SPDX-License-Identifier: Apache-2.0
/**
 * The interview for a new song. One question per screen; each lens asks only
 * its own questions, in the order set out in the plan, and the representative
 * path asks who they collect for, then runs that person's lens in the third
 * person. Answers given once (society, IPI, publisher, band members) are
 * pre-filled next time.
 */

import { useState } from "preact/hooks";
import { lyricsRecord, personName, type PreparedFile } from "../db/store";
import { aiQuestion, aspectsForLens, DECLARATION_OPTIONS } from "../model/aspects";
import { newId, now } from "../model/ids";
import { CAPACITY_LABELS, LENSES } from "../model/lenses";
import {
  CAPACITIES,
  DEALS,
  PRODUCER_CONTRIBUTIONS,
  songSchema,
  type AspectId,
  type AttributeType,
  type Capacity,
  type Contributor,
  type DeclarationAnswer,
  type LensId,
  type OutsideDocument,
  type Person,
  type Profile,
  type Song,
} from "../model/schema";
import { columnStatus, describeColumn, formatShare, parseShare, splitEqually } from "../model/shares";
import { navigate, useAction, useStore } from "./app-state";
import { CoffeeStrip } from "./CoffeeStrip";
import { Checks, Choices, FilePicker, Fingerprint, PersonPicker, TextArea, TextField } from "./components";
import { coffeePhase } from "./progress";

type PersonRef = { key: string; personId?: string; newName?: string };
type Attached = { key: string; label: string; file: PreparedFile };

interface Draft {
  lens: LensId | null;
  capacity: Capacity;
  company: string;
  clientId: string;
  newClientName: string;
  agreement: PreparedFile | null;
  agreementNote: string;
  title: string;
  artist: string;
  wrote: "words" | "music" | "both" | null;
  withCowriters: boolean | null;
  cowriters: PersonRef[];
  shares: Record<string, string>;
  society: string;
  ipi: string;
  publisherMode: "publisher" | "self" | "unknown";
  publisher: string;
  samples: "no" | "yes" | "unsure" | null;
  samplesNote: string;
  contributions: (typeof PRODUCER_CONTRIBUTIONS)[number][];
  wroteMusic: boolean | null;
  deal: (typeof DEALS)[number] | null;
  dealDetail: string;
  beatLicence: string;
  setup: "solo" | "band" | null;
  bandName: string;
  members: PersonRef[];
  recordingOwner: string;
  featured: PersonRef[];
  session: PersonRef[];
  released: boolean | null;
  releaseDate: string;
  labelOrDistributor: string;
  isrc: string;
  upc: string;
  neighbouringSociety: string;
  aspects: Partial<Record<AspectId, DeclarationAnswer>>;
  lyrics: string;
  files: Attached[];
}

const SUBJECT = "subject";

const DEAL_LABELS: Record<(typeof DEALS)[number], string> = {
  share: "A share of the master",
  points: "Points (royalty)",
  "flat-fee": "A flat fee",
  "work-for-hire": "Work for hire",
  "not-agreed": "Not agreed yet",
};

const CONTRIBUTION_LABELS: Record<(typeof PRODUCER_CONTRIBUTIONS)[number], string> = {
  beat: "Beat",
  arrangement: "Arrangement",
  recording: "Recording",
  mix: "Mix",
  master: "Master",
};

function typeOf(file: PreparedFile): AttributeType {
  const type = file.media.mediaType;
  if (type.startsWith("audio/")) return "audio";
  if (type.startsWith("image/")) return "image";
  if (type.startsWith("video/")) return "video";
  return "file";
}

interface Step {
  id: string;
  question: string;
  hint?: string;
  valid?: boolean;
  body: preact.JSX.Element;
}

export function Interview() {
  const { store, data } = useStore();
  const profile = data.profile!;
  const representative = profile.mode === "representative";
  const self = store.person(profile.selfPersonId)!;

  const initial = (): Draft => ({
    lens: representative ? null : profile.lens,
    capacity: profile.representative?.capacity ?? "manager",
    company: profile.representative?.company ?? "",
    clientId: profile.clientIds[0] ?? "",
    newClientName: "",
    agreement: null,
    agreementNote: "",
    title: "",
    artist: "",
    wrote: null,
    withCowriters: null,
    cowriters: [],
    shares: {},
    society: "",
    ipi: "",
    publisherMode: "unknown",
    publisher: "",
    samples: null,
    samplesNote: "",
    contributions: [],
    wroteMusic: null,
    deal: null,
    dealDetail: "",
    beatLicence: "",
    setup: null,
    bandName: "",
    members: [],
    recordingOwner: "",
    featured: [],
    session: [],
    released: null,
    releaseDate: "",
    labelOrDistributor: "",
    isrc: "",
    upc: "",
    neighbouringSociety: "",
    aspects: {},
    lyrics: "",
    files: [],
  });

  const [draft, setDraft] = useState<Draft>(initial);
  const [index, setIndex] = useState(0);
  const [prefilledFor, setPrefilledFor] = useState<string | null>(null);
  const action = useAction();
  const set = (patch: Partial<Draft>) => setDraft((current) => ({ ...current, ...patch }));

  const subjectPerson: Person | undefined = representative ? store.person(draft.clientId) : self;
  const subjectName = representative
    ? subjectPerson
      ? personName(subjectPerson)
      : draft.newClientName.trim() || "your client"
    : "you";
  const you = representative ? subjectName : "you";
  const your = representative ? `${subjectName}'s` : "your";
  const Your = representative ? `${subjectName}'s` : "Your";

  /** Fill in what we already know about this person, once per person. */
  const prefill = () => {
    const key = subjectPerson?.id ?? `new:${draft.newClientName}`;
    if (prefilledFor === key) return;
    setPrefilledFor(key);
    const patch: Partial<Draft> = {};
    if (subjectPerson) {
      patch.society = subjectPerson.society;
      patch.ipi = subjectPerson.ipi;
      patch.publisher = subjectPerson.publisher;
      if (subjectPerson.publisher) patch.publisherMode = "publisher";
      patch.neighbouringSociety = subjectPerson.neighbouringSociety;
      const lastBand = [...data.songs]
        .reverse()
        .find((song) => song.subjectPersonId === subjectPerson.id && song.performer?.setup === "band");
      if (lastBand) {
        patch.bandName = lastBand.performer?.bandName ?? "";
        patch.members = store
          .contributorsOf(lastBand.id)
          .filter((contributor) => contributor.role === "Band member")
          .map((contributor) => ({ key: newId("C"), personId: contributor.personId }));
      }
    }
    set(patch);
  };

  const refName = (ref: PersonRef) => (ref.personId ? personName(store.person(ref.personId)) : ref.newName!);
  const addRef = (list: PersonRef[], choice: { personId: string } | { newName: string }) => [
    ...list,
    { key: newId("C"), ...choice },
  ];
  const refList = (field: "cowriters" | "members" | "featured" | "session", label: string) => (
    <div class="stack">
      {draft[field].length > 0 && (
        <ul class="history">
          {draft[field].map((ref) => (
            <li key={ref.key} class="row" style={{ justifyContent: "space-between" }}>
              <span>{refName(ref)}</span>
              <button
                type="button"
                class="small"
                onClick={() => set({ [field]: draft[field].filter((item) => item.key !== ref.key) })}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      <PersonPicker
        label={label}
        people={data.people}
        exclude={[profile.selfPersonId, ...(subjectPerson ? [subjectPerson.id] : [])]}
        onPick={(choice) => set({ [field]: addRef(draft[field], choice) })}
      />
    </div>
  );

  const shareHolders: PersonRef[] = [{ key: SUBJECT }, ...draft.cowriters];
  const shareValues = shareHolders.map((holder) => parseShare(draft.shares[holder.key] ?? ""));
  const sharesValid = shareValues.every((value) => value !== undefined);
  const shareStatus = columnStatus(shareValues.map((value) => (value === undefined ? null : value)));

  const ownedAspects = (lens: LensId | null): AspectId[] =>
    lens
      ? aspectsForLens(lens, {
          lenses: [lens],
          songwriter: draft.wrote
            ? { wrote: draft.wrote, withCowriters: false, publisherMode: "unknown" }
            : null,
          producer: {
            contributions: draft.contributions,
            wroteMusic: draft.wroteMusic === true,
            deal: "not-agreed",
            dealDetail: "",
            beatLicence: "",
          },
          performer: null,
        })
      : [];

  const titleStep = (question: string, artistLabel: string): Step => ({
    id: "title",
    question,
    valid: draft.title.trim().length > 0,
    body: (
      <div class="stack">
        <TextField
          label="Title"
          name="title"
          required
          value={draft.title}
          onInput={(title) => set({ title })}
          autoFocus
        />
        <TextField
          label={artistLabel}
          name="artist"
          value={draft.artist}
          onInput={(artist) => set({ artist })}
        />
      </div>
    ),
  });

  const samplesStep = (question: string): Step => ({
    id: "samples",
    question,
    valid: draft.samples !== null,
    body: (
      <div class="stack">
        <Choices
          name="samples"
          required
          value={draft.samples}
          onChange={(samples) => set({ samples })}
          options={[
            { value: "no", label: "No" },
            { value: "yes", label: "Yes" },
            { value: "unsure", label: "Not sure" },
          ]}
        />
        {draft.samples && draft.samples !== "no" && (
          <TextArea
            label="What was used, and where it came from"
            name="samplesNote"
            rows={3}
            maxLength={1000}
            value={draft.samplesNote}
            onInput={(samplesNote) => set({ samplesNote })}
          />
        )}
      </div>
    ),
  });

  const aiStep = (lens: LensId | null): Step | null => {
    const aspects = ownedAspects(lens);
    if (aspects.length === 0) return null;
    return {
      id: "ai",
      question: aspects.length === 1 ? aiQuestion(aspects[0]!) : "How were these parts made?",
      hint: "Your answer is recorded as your declaration, labelled Author supplied. You can change it later.",
      body: (
        <div class="stack">
          {aspects.map((aspect) => (
            <Choices
              key={aspect}
              legend={aspects.length === 1 ? undefined : aiQuestion(aspect)}
              name={`ai-${aspect}`}
              inline
              value={draft.aspects[aspect] ?? null}
              onChange={(answer) => set({ aspects: { ...draft.aspects, [aspect]: answer } })}
              options={DECLARATION_OPTIONS.map((option) => ({ value: option.answer, label: option.choice }))}
            />
          ))}
        </div>
      ),
    };
  };

  const fileList = () =>
    draft.files.length > 0 && (
      <ul class="history">
        {draft.files.map((item) => (
          <li key={item.key} class="row" style={{ justifyContent: "space-between" }}>
            <span>
              {item.label}: {item.file.media.name} <Fingerprint media={item.file.media} />
            </span>
            <button
              type="button"
              class="small"
              onClick={() => set({ files: draft.files.filter((file) => file.key !== item.key) })}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
    );
  const attach = (label: string) => (file: PreparedFile) =>
    setDraft((current) => ({ ...current, files: [...current.files, { key: newId("A"), label, file }] }));

  const songwriterSteps = (): Step[] => [
    titleStep("What's the song called?", "Artist (optional)"),
    {
      id: "wrote",
      question: `What did ${you} write?`,
      valid: draft.wrote !== null,
      body: (
        <Choices
          name="wrote"
          required
          value={draft.wrote}
          onChange={(wrote) => set({ wrote })}
          options={[
            { value: "words", label: "The words" },
            { value: "music", label: "The music" },
            { value: "both", label: "Both" },
          ]}
        />
      ),
    },
    {
      id: "cowriters",
      question: `Did ${you} write it alone or with co-writers?`,
      valid: draft.withCowriters === false || (draft.withCowriters === true && draft.cowriters.length > 0),
      body: (
        <div class="stack">
          <Choices
            name="withCowriters"
            required
            value={draft.withCowriters === null ? null : draft.withCowriters ? "with" : "alone"}
            onChange={(choice) => set({ withCowriters: choice === "with" })}
            options={[
              { value: "alone", label: "Alone" },
              { value: "with", label: "With co-writers" },
            ]}
          />
          {draft.withCowriters && refList("cowriters", "Co-writer")}
        </div>
      ),
    },
    {
      id: "shares",
      question: "How is the composition shared?",
      hint: "Shares must total exactly 100.00 for a complete split sheet. Zero is allowed. Leave them blank to decide later.",
      valid: sharesValid,
      body: (
        <div class="stack">
          <table>
            <thead>
              <tr>
                <th>Writer</th>
                <th class="num">Composition %</th>
              </tr>
            </thead>
            <tbody>
              {shareHolders.map((holder, row) => (
                <tr key={holder.key}>
                  <td>
                    {holder.key === SUBJECT
                      ? representative
                        ? subjectName
                        : `${self.legalName} (you)`
                      : refName(holder)}
                  </td>
                  <td class="num">
                    <input
                      class="share"
                      inputMode="decimal"
                      aria-label={`Composition share for ${holder.key === SUBJECT ? subjectName : refName(holder)}`}
                      aria-invalid={shareValues[row] === undefined}
                      value={draft.shares[holder.key] ?? ""}
                      placeholder="0.00"
                      onInput={(event) =>
                        set({
                          shares: { ...draft.shares, [holder.key]: (event.target as HTMLInputElement).value },
                        })
                      }
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div class="row" style={{ justifyContent: "space-between" }}>
            <button
              type="button"
              class="small"
              onClick={() => {
                const split = splitEqually(shareHolders.length);
                set({
                  shares: Object.fromEntries(
                    shareHolders.map((holder, row) => [holder.key, formatShare(split[row])]),
                  ),
                });
              }}
            >
              Split equally
            </button>
            <span class={shareStatus.complete ? "chip accent" : "chip"}>{describeColumn(shareStatus)}</span>
          </div>
          {!sharesValid && <p class="error-text">Use a number from 0 to 100 with at most two decimals.</p>}
        </div>
      ),
    },
    {
      id: "society",
      question: `${Your} society and IPI`,
      hint: "The performing rights society that collects for the writer, and their IPI number if they have one.",
      body: (
        <div class="grid-2">
          <TextField
            label="Society"
            name="society"
            value={draft.society}
            onInput={(society) => set({ society })}
            placeholder="e.g. PRS, ASCAP, BMI, SOCAN"
          />
          <TextField
            label="IPI number"
            name="ipi"
            value={draft.ipi}
            maxLength={20}
            onInput={(ipi) => set({ ipi })}
          />
        </div>
      ),
    },
    {
      id: "publisher",
      question: `Does ${you} have a publisher, or self-publish?`,
      body: (
        <div class="stack">
          <Choices
            name="publisherMode"
            value={draft.publisherMode}
            onChange={(publisherMode) => set({ publisherMode })}
            options={[
              { value: "publisher", label: "Has a publisher" },
              { value: "self", label: "Self-published" },
              { value: "unknown", label: "Not sure" },
            ]}
          />
          {draft.publisherMode === "publisher" && (
            <TextField
              label="Publisher"
              name="publisher"
              value={draft.publisher}
              onInput={(publisher) => set({ publisher })}
            />
          )}
        </div>
      ),
    },
    samplesStep("Does it use any samples or interpolations?"),
    ...[aiStep("songwriter")].filter((step): step is Step => step !== null),
    {
      id: "materials",
      question: "Add lyrics, a voice memo or a lead sheet",
      hint: "Optional. Files stay in this browser; the tracker stores a SHA-256 fingerprint of each one.",
      body: (
        <div class="stack">
          {draft.wrote !== "music" && (
            <TextArea
              label="Lyrics"
              name="lyrics"
              value={draft.lyrics}
              onInput={(lyrics) => set({ lyrics })}
            />
          )}
          <FilePicker label="Voice memo" accept="audio/*" onPicked={attach("Voice memo")} name="voiceMemo" />
          <FilePicker
            label="Lead sheet"
            accept="application/pdf,image/*"
            onPicked={attach("Lead sheet")}
            name="leadSheet"
          />
          {fileList()}
        </div>
      ),
    },
  ];

  const producerSteps = (): Step[] => [
    titleStep("What's the track, and whose is it?", "Artist"),
    {
      id: "contributions",
      question: `What did ${you} contribute?`,
      valid: draft.contributions.length > 0,
      body: (
        <Checks
          name="contributions"
          required
          values={draft.contributions}
          onChange={(contributions) => set({ contributions })}
          options={PRODUCER_CONTRIBUTIONS.map((value) => ({ value, label: CONTRIBUTION_LABELS[value] }))}
        />
      ),
    },
    {
      id: "wroteMusic",
      question: `Did ${you} write any of the music?`,
      valid: draft.wroteMusic !== null,
      body: (
        <Choices
          name="wroteMusic"
          required
          value={draft.wroteMusic === null ? null : draft.wroteMusic ? "yes" : "no"}
          onChange={(choice) => set({ wroteMusic: choice === "yes" })}
          options={[
            { value: "yes", label: "Yes", hint: "Composition details and shares are added to the record." },
            { value: "no", label: "No" },
          ]}
        />
      ),
    },
    {
      id: "deal",
      question: `What's ${your} deal on the recording?`,
      valid: draft.deal !== null && (draft.deal !== "share" || parseShare(draft.dealDetail) !== undefined),
      body: (
        <div class="stack">
          <Choices
            name="deal"
            required
            value={draft.deal}
            onChange={(deal) => set({ deal })}
            options={DEALS.map((value) => ({ value, label: DEAL_LABELS[value] }))}
          />
          {draft.deal === "share" && (
            <TextField
              label="Master share %"
              name="dealDetail"
              required
              value={draft.dealDetail}
              onInput={(dealDetail) => set({ dealDetail })}
              placeholder="e.g. 25.00"
            />
          )}
          {(draft.deal === "points" || draft.deal === "flat-fee") && (
            <TextField
              label={draft.deal === "points" ? "Points" : "Fee"}
              name="dealDetail"
              value={draft.dealDetail}
              onInput={(dealDetail) => set({ dealDetail })}
            />
          )}
        </div>
      ),
    },
    {
      id: "beatLicence",
      question: "Is there a beat licence?",
      hint: "Optional. For example the licence type, where it was bought, or who granted it.",
      body: (
        <TextArea
          label="Beat licence"
          name="beatLicence"
          rows={3}
          maxLength={500}
          value={draft.beatLicence}
          onInput={(beatLicence) => set({ beatLicence })}
        />
      ),
    },
    samplesStep("Were any samples, loops or packs used?"),
    ...[aiStep("producer")].filter((step): step is Step => step !== null),
    {
      id: "materials",
      question: "Add stems or a bounce",
      hint: "Optional. Files stay in this browser; the tracker stores a SHA-256 fingerprint of each one.",
      body: (
        <div class="stack">
          <FilePicker label="Bounce" accept="audio/*" onPicked={attach("Bounce")} name="bounce" />
          <FilePicker
            label="Stems"
            accept="audio/*,application/zip"
            onPicked={attach("Stems")}
            name="stems"
          />
          {fileList()}
        </div>
      ),
    },
  ];

  const performerSteps = (): Step[] => [
    titleStep("What's the recording, and the artist name?", "Artist name"),
    {
      id: "setup",
      question: "Solo or band?",
      valid: draft.setup !== null,
      body: (
        <div class="stack">
          <Choices
            name="setup"
            required
            value={draft.setup}
            onChange={(setup) => set({ setup })}
            options={[
              { value: "solo", label: "Solo" },
              { value: "band", label: "Band" },
            ]}
          />
          {draft.setup === "band" && (
            <>
              <TextField
                label="Band name"
                name="bandName"
                value={draft.bandName}
                onInput={(bandName) => set({ bandName })}
              />
              {refList("members", "Band member")}
            </>
          )}
        </div>
      ),
    },
    {
      id: "owner",
      question: "Who owns the recording?",
      hint: "As you understand it today: for example the artist, the band, a label.",
      body: (
        <TextField
          label="Owner of the recording"
          name="recordingOwner"
          value={draft.recordingOwner}
          onInput={(recordingOwner) => set({ recordingOwner })}
        />
      ),
    },
    {
      id: "guests",
      question: "Any featured or session performers?",
      hint: "Optional.",
      body: (
        <div class="stack">
          <h3>Featured</h3>
          {refList("featured", "Featured performer")}
          <h3>Session</h3>
          {refList("session", "Session performer")}
        </div>
      ),
    },
    {
      id: "release",
      question: "Is it out yet?",
      valid: draft.released !== null,
      body: (
        <div class="stack">
          <Choices
            name="released"
            required
            value={draft.released === null ? null : draft.released ? "yes" : "no"}
            onChange={(choice) => set({ released: choice === "yes" })}
            options={[
              { value: "yes", label: "Yes, it's released" },
              { value: "no", label: "Not yet" },
            ]}
          />
          {draft.released && (
            <div class="grid-2">
              <TextField
                label="Release date"
                type="date"
                name="releaseDate"
                value={draft.releaseDate}
                onInput={(releaseDate) => set({ releaseDate })}
              />
              <TextField
                label="Label or distributor"
                name="labelOrDistributor"
                value={draft.labelOrDistributor}
                onInput={(labelOrDistributor) => set({ labelOrDistributor })}
              />
              <TextField
                label="ISRC"
                name="isrc"
                maxLength={15}
                value={draft.isrc}
                onInput={(isrc) => set({ isrc })}
              />
              <TextField
                label="UPC"
                name="upc"
                maxLength={14}
                value={draft.upc}
                onInput={(upc) => set({ upc })}
              />
            </div>
          )}
        </div>
      ),
    },
    {
      id: "neighbouring",
      question: `${Your} neighbouring-rights society`,
      hint: "The society that collects for performers on recordings, for example PPL or SoundExchange. Optional.",
      body: (
        <TextField
          label="Neighbouring-rights society"
          name="neighbouringSociety"
          value={draft.neighbouringSociety}
          onInput={(neighbouringSociety) => set({ neighbouringSociety })}
        />
      ),
    },
    ...[aiStep("performer")].filter((step): step is Step => step !== null),
    {
      id: "materials",
      question: "Add the recording, artwork or video",
      hint: "Optional. Files stay in this browser; the tracker stores a SHA-256 fingerprint of each one.",
      body: (
        <div class="stack">
          <FilePicker label="Recording" accept="audio/*" onPicked={attach("Recording")} name="recording" />
          <FilePicker label="Artwork" accept="image/*" onPicked={attach("Artwork")} name="artwork" />
          <FilePicker label="Video" accept="video/*" onPicked={attach("Video")} name="video" />
          {fileList()}
        </div>
      ),
    },
  ];

  const lensQuestion: Step = {
    id: "lens",
    question: representative
      ? `What was ${subjectName}'s part in this song?`
      : "What was your part in this song?",
    hint: "Pick one. You can add another part later, on purpose, from the song's page.",
    valid: draft.lens !== null,
    body: (
      <Choices
        name="lens"
        required
        value={draft.lens}
        onChange={(lens) => {
          set({ lens });
          prefill();
        }}
        options={(Object.keys(LENSES) as LensId[]).map((lens) => ({
          value: lens,
          label: LENSES[lens].label,
          hint: LENSES[lens].part,
        }))}
      />
    ),
  };

  const clientStep: Step = {
    id: "client",
    question: "Who are you collecting for?",
    hint: "You prepare the record for them. You're never added as a contributor.",
    valid: draft.clientId !== "" || draft.newClientName.trim() !== "",
    body: (
      <div class="stack">
        <div class="grid-2">
          <label class="field">
            <span>Your capacity</span>
            <select
              name="capacity"
              value={draft.capacity}
              onChange={(event) => set({ capacity: (event.target as HTMLSelectElement).value as Capacity })}
            >
              {CAPACITIES.map((capacity) => (
                <option key={capacity} value={capacity}>
                  {CAPACITY_LABELS[capacity]}
                </option>
              ))}
            </select>
          </label>
          <TextField
            label="Your company"
            name="company"
            value={draft.company}
            onInput={(company) => set({ company })}
          />
        </div>
        {profile.clientIds.length > 0 && (
          <label class="field">
            <span>Client</span>
            <select
              name="client"
              value={draft.clientId}
              onChange={(event) => set({ clientId: (event.target as HTMLSelectElement).value })}
            >
              {profile.clientIds.map((id) => (
                <option key={id} value={id}>
                  {personName(store.person(id))}
                </option>
              ))}
              <option value="">Someone new…</option>
            </select>
          </label>
        )}
        {draft.clientId === "" && (
          <TextField
            label="Client's name"
            name="clientName"
            required
            value={draft.newClientName}
            onInput={(newClientName) => set({ newClientName })}
            placeholder="Legal or stage name"
          />
        )}
      </div>
    ),
  };

  const agreementStep: Step = {
    id: "agreement",
    question: `Anything in writing between you and ${subjectName}?`,
    hint: "Optional. A management, publishing or label agreement. It's stored in this browser and labelled Author supplied.",
    body: (
      <div class="stack">
        <FilePicker label="Agreement" name="agreement" onPicked={(agreement) => set({ agreement })} />
        {draft.agreement && (
          <p class="small">
            {draft.agreement.media.name} <Fingerprint media={draft.agreement.media} />
          </p>
        )}
        <TextArea
          label="Note"
          name="agreementNote"
          rows={3}
          maxLength={2000}
          value={draft.agreementNote}
          onInput={(agreementNote) => set({ agreementNote })}
        />
      </div>
    ),
  };

  const steps: Step[] = (() => {
    const lensSteps =
      draft.lens === "songwriter"
        ? songwriterSteps().filter((step) => step.id !== "shares" || draft.withCowriters)
        : draft.lens === "producer"
          ? producerSteps()
          : draft.lens === "performer"
            ? performerSteps()
            : [];
    return representative
      ? [clientStep, lensQuestion, ...lensSteps, ...(draft.lens ? [agreementStep] : [])]
      : [lensQuestion, ...lensSteps];
  })();

  const step = steps[Math.min(index, steps.length - 1)]!;
  const last = index >= steps.length - 1 && draft.lens !== null;
  // The longest path this part can take (shares included), or a songwriter's
  // while a representative has yet to pick the part: the coffee strip spreads
  // its phases over it.
  const planned =
    (representative ? 3 : 1) +
    (draft.lens === "producer"
      ? producerSteps()
      : draft.lens === "performer"
        ? performerSteps()
        : songwriterSteps()
    ).length;

  async function finish() {
    // Records created together get timestamps a millisecond apart, so they keep their order.
    const start = Date.now();
    let tick = 0;
    const at = () => new Date(start + tick++).toISOString();
    const people: Person[] = [];
    const resolve = (ref: PersonRef): string => {
      if (ref.personId) return ref.personId;
      const person = store.newPerson(ref.newName!, {}, at());
      people.push(person);
      return person.id;
    };

    let subject: Person;
    let profileUpdate: Profile | undefined;
    if (representative && !draft.clientId) {
      subject = store.newPerson(draft.newClientName.trim(), {}, at());
      profileUpdate = {
        ...profile,
        clientIds: [...profile.clientIds, subject.id],
        representative: { capacity: draft.capacity, company: draft.company },
      };
    } else {
      subject = representative ? store.person(draft.clientId)! : self;
      if (representative) {
        profileUpdate = { ...profile, representative: { capacity: draft.capacity, company: draft.company } };
      }
    }
    const lens = draft.lens!;
    const writes = lens === "songwriter" || (lens === "producer" && draft.wroteMusic);
    const before = subject;
    subject = {
      ...subject,
      ...(writes ? { society: draft.society.trim(), ipi: draft.ipi.trim() } : {}),
      ...(lens === "songwriter" && draft.publisherMode === "publisher"
        ? { publisher: draft.publisher.trim() }
        : {}),
      ...(lens === "performer" ? { neighbouringSociety: draft.neighbouringSociety.trim() } : {}),
      updatedAt: before.updatedAt,
    };
    const changed = (Object.keys(subject) as (keyof Person)[]).some((key) => subject[key] !== before[key]);
    if (changed || !store.person(subject.id)) people.unshift({ ...subject, updatedAt: now() });

    const songId = newId("S");
    const declaredAt = now();
    const aspects: Song["aspects"] = {};
    for (const aspect of ownedAspects(lens)) {
      const answer = draft.aspects[aspect];
      if (answer) aspects[aspect] = { answer, declaredBy: profile.selfPersonId, declaredAt };
    }

    const song: Song = songSchema.parse({
      id: songId,
      title: draft.title.trim(),
      artist: draft.artist.trim(),
      firstVersionId: null,
      versionKind: "first",
      subjectPersonId: subject.id,
      representation: representative
        ? {
            preparedById: profile.selfPersonId,
            clientId: subject.id,
            capacity: draft.capacity,
            company: draft.company.trim(),
          }
        : null,
      lenses: [lens],
      songwriter:
        lens === "songwriter"
          ? {
              wrote: draft.wrote!,
              withCowriters: draft.withCowriters === true,
              publisherMode: draft.publisherMode,
            }
          : null,
      producer:
        lens === "producer"
          ? {
              contributions: draft.contributions,
              wroteMusic: draft.wroteMusic === true,
              deal: draft.deal!,
              dealDetail:
                draft.deal === "share"
                  ? formatShare(parseShare(draft.dealDetail) ?? null)
                  : draft.dealDetail.trim(),
              beatLicence: draft.beatLicence.trim(),
            }
          : null,
      performer:
        lens === "performer"
          ? {
              setup: draft.setup!,
              bandName: draft.bandName.trim(),
              recordingOwner: draft.recordingOwner.trim(),
              released: draft.released === true,
              releaseDate: draft.released ? draft.releaseDate : "",
              labelOrDistributor: draft.released ? draft.labelOrDistributor.trim() : "",
              isrc: draft.released ? draft.isrc.trim() : "",
              upc: draft.released ? draft.upc.trim() : "",
            }
          : null,
      samples:
        draft.samples && lens !== "performer"
          ? { answer: draft.samples, note: draft.samples === "no" ? "" : draft.samplesNote.trim() }
          : null,
      lyrics: lens === "songwriter" && draft.wrote !== "music" ? await lyricsRecord(draft.lyrics) : null,
      aspects,
      createdAt: at(),
      updatedAt: at(),
    });

    const contributors: Contributor[] = [];
    const contributor = (
      personId: string,
      role: string,
      aspectIds: AspectId[],
      shares: Partial<Contributor> = {},
    ) => {
      const stamp = at();
      contributors.push({
        id: newId("C"),
        songId,
        personId,
        role,
        aspects: aspectIds,
        compositionShare: null,
        masterShare: null,
        ...shares,
        createdAt: stamp,
        updatedAt: stamp,
      });
    };

    if (lens === "songwriter") {
      const role = draft.wrote === "words" ? "Lyricist" : draft.wrote === "music" ? "Composer" : "Songwriter";
      const subjectShare = draft.withCowriters ? (parseShare(draft.shares[SUBJECT] ?? "") ?? null) : 10_000;
      contributor(subject.id, role, ownedAspects("songwriter"), { compositionShare: subjectShare });
      if (draft.withCowriters) {
        for (const ref of draft.cowriters) {
          contributor(resolve(ref), "Co-writer", ["lyrics", "music"], {
            compositionShare: parseShare(draft.shares[ref.key] ?? "") ?? null,
          });
        }
      }
    }
    if (lens === "producer") {
      const masterShare = draft.deal === "share" ? (parseShare(draft.dealDetail) ?? null) : null;
      contributor(subject.id, "Producer", ownedAspects("producer"), { masterShare });
    }
    if (lens === "performer") {
      contributor(subject.id, draft.setup === "band" ? "Band member" : "Artist", ["vocals"]);
      if (draft.setup === "band")
        draft.members.forEach((ref) => contributor(resolve(ref), "Band member", ["production"]));
      draft.featured.forEach((ref) => contributor(resolve(ref), "Featured performer", ["vocals"]));
      draft.session.forEach((ref) => contributor(resolve(ref), "Session performer", ["production"]));
    }

    const attributes = draft.files.map(({ label, file }) => {
      const stamp = at();
      return {
        attribute: {
          id: newId("A"),
          songId,
          label,
          type: typeOf(file),
          text: "",
          mediaId: file.media.id,
          sources: [],
          createdAt: stamp,
          updatedAt: stamp,
        },
        file,
      };
    });

    const documents: { document: OutsideDocument; file?: PreparedFile }[] = [];
    if (representative && (draft.agreement || draft.agreementNote.trim())) {
      const stamp = at();
      documents.push({
        document: {
          id: newId("D"),
          songId,
          company: draft.company.trim() || profile.displayName,
          kind: "other",
          reference: "",
          date: "",
          mediaId: draft.agreement?.media.id ?? null,
          note: [
            `Agreement between ${profile.displayName} and ${personName(subject)}.`,
            draft.agreementNote.trim(),
          ]
            .filter(Boolean)
            .join(" "),
          sources: [],
          createdAt: stamp,
          updatedAt: stamp,
        },
        file: draft.agreement ?? undefined,
      });
    }

    const created = await store.createSong({
      song,
      contributors,
      people,
      attributes,
      documents,
      profile: profileUpdate,
    });
    navigate("song", created.id);
  }

  return (
    <div class="narrow">
      <CoffeeStrip phase={coffeePhase(index, planned, last, action.busy)} />
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (step.valid === false) return;
          if (step.id === "client" || step.id === "lens") prefill();
          if (last) void action.run(finish);
          else setIndex(index + 1);
        }}
      >
        <h1 class="question">{step.question}</h1>
        {step.hint && <p class="muted">{step.hint}</p>}
        <div class="card" style={{ marginTop: "1rem" }}>
          {step.body}
        </div>
        {action.error && <p class="error-text">{action.error}</p>}
        <div class="step-actions">
          <button type="button" onClick={() => (index === 0 ? navigate() : setIndex(index - 1))}>
            {index === 0 ? "Cancel" : "Back"}
          </button>
          <button type="submit" class="primary" disabled={step.valid === false || action.busy}>
            {last ? (action.busy ? "Saving…" : "Save song") : "Next"}
          </button>
        </div>
      </form>
    </div>
  );
}
