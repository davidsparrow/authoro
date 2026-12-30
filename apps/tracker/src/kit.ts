// SPDX-License-Identifier: Apache-2.0
/**
 * The Authoro Kit: everything the tracker holds about one work, in one zip,
 * to send to a lawyer, a manager, a label or a collaborator.
 *
 *   index.html         a readable summary of every version, printable to PDF
 *   README.txt         what each part is, who said it, and how to check it
 *   fingerprints.txt   the SHA-256 of every other file, for `shasum -a 256 -c`
 *   manifest.json      the same list and the work's history, for software
 *   versions/1-first-version/
 *     split-sheet.html, splitmark.svg, authoro-draft.json, lyrics.txt, files/…
 *
 * Everything in it is Author supplied: the tracker records what its user
 * says, on their own computer, by that computer's clock. The only check it
 * makes is the fingerprint: whether a file still has the SHA-256 recorded when
 * it was added. Notes and "Stored at" links stay out unless the author asks
 * for them, because a share link can open a folder for anyone who has it.
 *
 * Nothing here touches the page or the database: the caller passes the
 * records, a way to read a file's bytes, and the split sheet's HTML.
 */

import { describeSource, formatHash, isOwnerOnly, sha256Hex, type Source } from "@authoro/core";
import { buildCloudDraft } from "./cloud-draft";
import { escapeXml } from "@authoro/splitmark";
import { safeFileName } from "./model/backup";
import { earlierAnswers, workedOn, type EarlierAnswer } from "./model/earlier-answers";
import { CAPACITY_LABELS } from "./model/lenses";
import type {
  Attribute,
  Contributor,
  HistoryEntry,
  Media,
  OutsideDocument,
  Person,
  Song,
} from "./model/schema";
import { formatShare } from "./model/shares";
import { AUTHOR_SUPPLIED, markFor } from "./model/splitmark";
import { VERSION_LABELS } from "./model/versions";
import { splitMarkSheetSvg } from "./splitmark-sheet";
import { formatDate, formatDateTime } from "./ui/download";

export const KIT_SCHEMA = "authoro-kit/1";

export interface KitOptions {
  /** Free-text notes on people, paperwork and links. */
  notes: boolean;
  /** "Stored at" links, which can open a folder for anyone who has them. */
  storage: boolean;
}

export const DEFAULT_KIT_OPTIONS: KitOptions = { notes: false, storage: false };

export interface KitInput {
  generatedAt: string;
  preparedBy: string;
  /** The first version first, then the rest in the order they were made. */
  versions: Song[];
  people: ReadonlyMap<string, Person>;
  contributors: Contributor[];
  attributes: Attribute[];
  documents: OutsideDocument[];
  media: ReadonlyMap<string, Media>;
  history: HistoryEntry[];
  options: KitOptions;
  /** A stored file's bytes, or undefined if this browser no longer has them. */
  fileBytes: (mediaId: string) => Promise<Uint8Array | undefined>;
  /** One version's printable split sheet, as a standalone HTML page. */
  splitSheetHtml: (version: Song) => string;
}

export interface KitFile {
  path: string;
  /** What it is, in a few words. */
  label: string;
  /** The version's number in the kit, or null for the kit's own files. */
  version: number | null;
  sha256: string;
  bytes: number;
  /** The fingerprint the tracker recorded when the file was added, if it recorded one. */
  recorded: string | null;
}

export interface MissingFile {
  version: number;
  label: string;
  name: string;
  recorded: string | null;
}

export interface KitManifest {
  schema: typeof KIT_SCHEMA;
  generatedAt: string;
  preparedBy: string;
  label: typeof AUTHOR_SUPPLIED;
  work: { title: string; artist: string; firstVersionId: string };
  options: KitOptions;
  versions: { number: number; id: string; title: string; kind: string; folder: string; createdAt: string }[];
  /** Every file in the kit except fingerprints.txt and this manifest. */
  files: KitFile[];
  /** Files the tracker knows about but this browser no longer holds. */
  missing: MissingFile[];
  /** The work's entries from the tracker's history chain. */
  history: HistoryEntry[];
}

export interface Kit {
  fileName: string;
  /** Path to bytes, in the order they belong in the zip. */
  files: Record<string, Uint8Array>;
  manifest: KitManifest;
}

/** "Paper Lanterns" → "paper-lanterns": the same download name in every browser. */
export function slug(title: string, fallback = "work"): string {
  return (
    safeFileName(title)
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-+|-+$/g, "") || fallback
  );
}

const encoder = new TextEncoder();
const encode = (text: string) => encoder.encode(text);

async function fingerprint(bytes: Uint8Array): Promise<string> {
  return formatHash(await sha256Hex(bytes));
}

/** The hex digest alone, as `shasum` prints it. */
function hexOf(hash: string): string {
  return hash.replace(/^sha256:/, "");
}

function nameOf(people: ReadonlyMap<string, Person>, id: string): string {
  const person = people.get(id);
  return person ? person.stageName || person.legalName : "Unknown person";
}

/** An answer from before SplitMark, as it was given. */
function earlierLine(answer: EarlierAnswer, people: ReadonlyMap<string, Person>): string {
  return `${answer.part}: ${answer.label} (declared by ${nameOf(people, answer.declaredBy)} on ${formatDate(answer.declaredAt)})`;
}

const DOCUMENT_KIND_LABELS: Record<OutsideDocument["kind"], string> = {
  society: "Society",
  distributor: "Distributor",
  publisher: "Publisher",
  label: "Label",
  other: "Other",
};

export async function buildKit(input: KitInput): Promise<Kit> {
  const first = input.versions[0];
  if (!first) throw new Error("A kit needs at least one version.");
  const { options, people } = input;

  const versionFiles: Record<string, Uint8Array> = {};
  const entries: KitFile[] = [];
  const missing: MissingFile[] = [];
  const add = async (
    path: string,
    bytes: Uint8Array,
    label: string,
    version: number | null,
    recorded: string | null = null,
  ) => {
    versionFiles[path] = bytes;
    entries.push({
      path,
      label,
      version,
      sha256: await fingerprint(bytes),
      bytes: bytes.byteLength,
      recorded,
    });
  };

  const folders = input.versions.map(
    (version, index) => `versions/${index + 1}-${slug(VERSION_LABELS[version.versionKind], "version")}`,
  );

  for (const [index, version] of input.versions.entries()) {
    const number = index + 1;
    const folder = folders[index]!;
    const contributors = input.contributors.filter((record) => record.songId === version.id);
    const attributes = input.attributes.filter((record) => record.songId === version.id);
    const documents = input.documents.filter((record) => record.songId === version.id);

    await add(`${folder}/split-sheet.html`, encode(input.splitSheetHtml(version)), "Split sheet", number);
    const svg = splitMarkSheetSvg({
      title: version.title,
      subtitle: [version.artist, VERSION_LABELS[version.versionKind], formatDate(input.generatedAt)]
        .filter(Boolean)
        .join(" · "),
      preparedBy: input.preparedBy,
      date: formatDate(input.generatedAt),
      mark: markFor(version, contributors),
      earlier: earlierAnswers(version)
        .filter((answer) => !answer.replaced)
        .map((answer) => earlierLine(answer, people)),
    });
    await add(`${folder}/splitmark.svg`, encode(svg), "SplitMark sheet", number);
    const draft = buildCloudDraft({
      song: version,
      preparedBy: input.preparedBy,
      people,
      contributors,
      attributes,
      documents,
      media: input.media,
    });
    await add(
      `${folder}/authoro-draft.json`,
      encode(JSON.stringify(draft, null, 2)),
      "Fingerprints and statements, for registering later",
      number,
    );
    if (version.lyrics) {
      await add(
        `${folder}/lyrics.txt`,
        encode(version.lyrics.text),
        "Lyrics",
        number,
        version.lyrics.contentHash,
      );
    }

    const used = new Set<string>();
    const place = (name: string, id: string) => {
      let path = `${folder}/files/${safeFileName(name)}`;
      if (used.has(path)) path = `${folder}/files/${id}-${safeFileName(name)}`;
      used.add(path);
      return path;
    };
    const addMedia = async (mediaId: string, label: string) => {
      const media = input.media.get(mediaId);
      if (!media) return;
      const bytes = await input.fileBytes(mediaId);
      if (!bytes) {
        missing.push({ version: number, label, name: media.name, recorded: media.contentHash });
        return;
      }
      await add(place(media.name, media.id), bytes, label, number, media.contentHash);
    };
    for (const attribute of attributes) {
      if (attribute.mediaId) await addMedia(attribute.mediaId, attribute.label);
      else if (attribute.text) {
        await add(
          place(`${attribute.label}.txt`, attribute.id),
          encode(attribute.text),
          attribute.label,
          number,
        );
      }
    }
    for (const document of documents) {
      if (document.mediaId) {
        await addMedia(
          document.mediaId,
          `${document.company} (${DOCUMENT_KIND_LABELS[document.kind].toLowerCase()})`,
        );
      }
    }
  }

  const index = summaryHtml(input, folders, entries, missing);
  const readme = readmeText(input);
  const kitFiles: Record<string, Uint8Array> = {};
  kitFiles["index.html"] = encode(index);
  kitFiles["README.txt"] = encode(readme);
  const ownEntries: KitFile[] = [
    {
      path: "index.html",
      label: "Summary",
      version: null,
      sha256: await fingerprint(kitFiles["index.html"]),
      bytes: kitFiles["index.html"].byteLength,
      recorded: null,
    },
    {
      path: "README.txt",
      label: "What's here",
      version: null,
      sha256: await fingerprint(kitFiles["README.txt"]),
      bytes: kitFiles["README.txt"].byteLength,
      recorded: null,
    },
  ];
  const listed = [...ownEntries, ...entries];

  const manifest: KitManifest = {
    schema: KIT_SCHEMA,
    generatedAt: input.generatedAt,
    preparedBy: input.preparedBy,
    label: AUTHOR_SUPPLIED,
    work: { title: first.title, artist: first.artist, firstVersionId: first.id },
    options,
    versions: input.versions.map((version, i) => ({
      number: i + 1,
      id: version.id,
      title: version.title,
      kind: version.versionKind,
      folder: folders[i]!,
      createdAt: version.createdAt,
    })),
    files: listed,
    missing,
    history: input.history,
  };

  const fingerprints = listed.map((entry) => `${hexOf(entry.sha256)}  ${entry.path}`).join("\n") + "\n";
  const files: Record<string, Uint8Array> = {
    "index.html": kitFiles["index.html"],
    "README.txt": kitFiles["README.txt"],
    "fingerprints.txt": encode(fingerprints),
    "manifest.json": encode(JSON.stringify(manifest, null, 2)),
    ...versionFiles,
  };
  return { fileName: `${slug(first.title)}-authoro-kit.zip`, files, manifest };
}

// ---------------------------------------------------------------- README

function readmeText(input: KitInput): string {
  const first = input.versions[0]!;
  const client = first.representation ? nameOf(input.people, first.representation.clientId) : null;
  const { notes, storage } = input.options;
  return [
    `"${first.title}": Authoro Kit`,
    `Prepared with the Authoro Works Tracker by ${input.preparedBy} on ${formatDate(input.generatedAt)}.`,
    ...(client ? [`Prepared for ${client}; not confirmed by ${client}.`] : []),
    "",
    "WHAT'S HERE",
    "  index.html          Start here: a readable summary of every version. Open it in a",
    "                      browser, and print it to PDF if you need paper.",
    "  fingerprints.txt    The SHA-256 fingerprint of every other file in this kit.",
    "  manifest.json       The same list, and the work's history, for software.",
    "  versions/           One folder per version, oldest first, each with:",
    "    split-sheet.html    the split sheet, to read or print",
    "    splitmark.svg       what was declared about how each part was made, and who shares it",
    "    authoro-draft.json  fingerprints and statements, for registering on Authoro later",
    "    lyrics.txt          the lyrics, where there are any",
    "    files/              the files and paperwork attached to that version",
    "",
    "WHO SAID WHAT",
    `  Everything in this kit was recorded by ${input.preparedBy} in the Authoro Works Tracker,`,
    "  on their own computer, and is labelled Author supplied. Nobody else has checked it,",
    "  and neither has Authoro.",
    "  Dates and times come from the clock of the computer the tracker ran on.",
    '  Where the summary says a file "matches", its SHA-256 fingerprint is the same as the',
    "  one the tracker recorded when the file was added. That is the only check in this kit.",
    "",
    "CHECKING A COPY",
    "  In a terminal, in this folder:   shasum -a 256 -c fingerprints.txt",
    "  On Windows:                      certutil -hashfile <file> SHA256",
    "  Every line should end in OK. A file that fails has changed since this kit was made.",
    "",
    "LEFT OUT OR INCLUDED",
    notes
      ? "  Notes on people, paperwork and links are included."
      : "  Notes on people, paperwork and links are left out.",
    storage
      ? '  "Stored at" links are included. Anyone with this kit can follow them.'
      : '  "Stored at" links are left out: a share link can open a folder for anyone who has it.',
    "",
    "This kit isn't a registration, a contract or legal advice.",
    "",
  ].join("\n");
}

// ---------------------------------------------------------------- Summary

const STYLE = `
:root{color-scheme:light}
body{font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;color:#161513;background:#fff;margin:0}
main{max-width:960px;margin:0 auto;padding:2rem 1.5rem 4rem}
h1{font-size:1.9rem;margin:0 0 .2rem}h2{font-size:1.35rem;margin:2.5rem 0 .25rem;padding-top:1rem;border-top:2px solid #161513}
h3{font-size:1rem;margin:1.5rem 0 .4rem}
.sub,.muted{color:#5b5852}.small{font-size:.85rem}
.box{border:1px solid #c9c4b8;background:#f6f3ec;border-radius:8px;padding:.8rem 1rem;margin:1.25rem 0}
.box p{margin:.35rem 0}
.tag{display:inline-block;font-size:.72rem;font-weight:600;border:1px solid #8a8478;border-radius:999px;padding:.05rem .45rem;margin-left:.4rem;vertical-align:middle}
table{border-collapse:collapse;width:100%;font-size:.88rem;margin:.25rem 0 .75rem}
th,td{text-align:left;vertical-align:top;border-bottom:1px solid #e2ddd2;padding:.35rem .5rem .35rem 0}
th{font-weight:600;color:#3b3934}
code,.hash{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.78rem;word-break:break-all}
ul{margin:.25rem 0 .75rem;padding-left:1.2rem}
.ok{color:#1f6b2c;font-weight:600}.warn{color:#8a2a12;font-weight:600}
@media print{h2{break-before:page}main{padding:0}a{color:inherit}}
`;

function summaryHtml(input: KitInput, folders: string[], entries: KitFile[], missing: MissingFile[]): string {
  const workFiles = entries.filter(
    (entry) => entry.path.includes("/files/") || entry.path.endsWith("/lyrics.txt"),
  ).length;
  const first = input.versions[0]!;
  const e = escapeXml;
  const parts: string[] = [];
  parts.push(`<h1>${e(first.title)}</h1>`);
  if (first.artist) parts.push(`<p class="sub">${e(first.artist)}</p>`);
  parts.push(
    `<p class="muted">Authoro Kit prepared with the Authoro Works Tracker by ${e(input.preparedBy)} on ${e(formatDateTime(input.generatedAt))}. ` +
      `${input.versions.length} version${input.versions.length === 1 ? "" : "s"}, ` +
      `${plural(workFiles, "file")}.</p>`,
  );
  parts.push(`<div class="box">
<p><strong>Who said what.</strong> Everything here was recorded by ${e(input.preparedBy)} in the Authoro Works Tracker on their own computer, and is ${e(AUTHOR_SUPPLIED)}. Nobody else has checked it, and neither has Authoro.</p>
<p><strong>Dates</strong> come from the clock of the computer the tracker ran on.</p>
<p><strong>The one check</strong> is the fingerprint. Each file's SHA-256 is listed in <code>fingerprints.txt</code>, and where the tracker recorded a fingerprint when the file was added, the file tables say whether the file still matches it.</p>
<p>This kit isn't a registration, a contract or legal advice.</p>
</div>`);

  for (const [index, version] of input.versions.entries()) {
    parts.push(versionSection(input, version, index + 1, folders[index]!, entries, missing));
  }
  parts.push(historySection(input));

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">
<title>Authoro Kit: ${e(first.title)}</title>
<style>${STYLE}</style></head>
<body><main>
${parts.join("\n")}
</main></body></html>
`;
}

function versionSection(
  input: KitInput,
  version: Song,
  number: number,
  folder: string,
  entries: KitFile[],
  missing: MissingFile[],
): string {
  const e = escapeXml;
  const { people, options } = input;
  const contributors = input.contributors.filter((record) => record.songId === version.id);
  const attributes = input.attributes.filter((record) => record.songId === version.id);
  const documents = input.documents.filter((record) => record.songId === version.id);
  const draft = buildCloudDraft({
    song: version,
    preparedBy: input.preparedBy,
    people,
    contributors,
    attributes,
    documents,
    media: input.media,
  });
  const out: string[] = [];
  const heading =
    VERSION_LABELS[version.versionKind] + (version.versionNote ? `: ${version.versionNote}` : "");
  out.push(`<section id="version-${number}">`);
  out.push(`<h2>${number}. ${e(heading)}</h2>`);
  out.push(
    `<p class="sub">${e([version.title, version.artist].filter(Boolean).join(" · "))} · added ${e(formatDate(version.createdAt))} · folder <code>${e(folder)}/</code></p>`,
  );

  // What the author says
  const details = detailLines(version);
  out.push(`<h3>What the author says<span class="tag">${e(AUTHOR_SUPPLIED)}</span></h3>`);
  // Answers a level has since replaced aren't what the author says now, but they were said, so they're listed.
  const replaced = earlierAnswers(version)
    .filter((answer) => answer.replaced)
    .map((answer) => `Said before, now replaced by a level: ${earlierLine(answer, people)}`);
  const statements = [...draft.statements.map((statement) => statement.text), ...details, ...replaced];
  out.push(
    statements.length
      ? `<ul>${statements.map((text) => `<li>${e(text)}</li>`).join("")}</ul>`
      : `<p class="muted">Nothing stated.</p>`,
  );
  if (version.representation) {
    const by = nameOf(people, version.representation.preparedById);
    const capacity = CAPACITY_LABELS[version.representation.capacity];
    out.push(
      `<p class="small muted">Prepared by ${e(by)} (${e(capacity)}${version.representation.company ? `, ${e(version.representation.company)}` : ""}).</p>`,
    );
  }

  // People
  if (contributors.length) {
    const head = [
      "Name",
      "Legal name",
      "Role",
      "Worked on",
      "Composition",
      "Master",
      "Society",
      "IPI",
      "Publisher",
    ];
    if (options.notes) head.push("Notes");
    const rows = contributors.map((contributor) => {
      const person = people.get(contributor.personId);
      const cells = [
        nameOf(people, contributor.personId),
        person?.legalName ?? "",
        contributor.role,
        workedOn(contributor),
        contributor.compositionShare == null ? "" : `${formatShare(contributor.compositionShare)}%`,
        contributor.masterShare == null ? "" : `${formatShare(contributor.masterShare)}%`,
        person?.society ?? "",
        person?.ipi ?? "",
        person?.publisher ?? "",
      ];
      if (options.notes) cells.push(person?.notes ?? "");
      return cells;
    });
    out.push(`<h3>People and shares</h3>${table(head, rows)}`);
  }

  // Sources
  const sourceRows: string[][] = [];
  const addSources = (about: string, list: readonly Source[]) => {
    for (const source of list) {
      if (isOwnerOnly(source) && !options.storage) continue;
      const row = [
        about,
        describeSource(source),
        source.url ?? "",
        source.date ? formatDate(source.date) : "",
      ];
      if (options.notes) row.push(source.note ?? "");
      sourceRows.push(row);
    }
  };
  addSources("The song", version.sources);
  for (const attribute of attributes) addSources(attribute.label, attribute.sources);
  for (const document of documents) addSources(document.company, document.sources);
  if (sourceRows.length) {
    const head = ["About", "Where", "Link", "Date"];
    if (options.notes) head.push("Note");
    out.push(
      `<h3>Where it was made, kept or sent<span class="tag">${e(AUTHOR_SUPPLIED)}</span></h3>${table(head, sourceRows, 2)}`,
    );
  }

  // Paperwork
  if (documents.length) {
    const head = ["From", "Kind", "Reference", "Date", "File"];
    if (options.notes) head.push("Note");
    const rows = documents.map((document) => {
      const media = document.mediaId ? input.media.get(document.mediaId) : undefined;
      const row = [
        document.company,
        DOCUMENT_KIND_LABELS[document.kind],
        document.reference,
        document.date ? formatDate(document.date) : "",
        media?.name ?? "",
      ];
      if (options.notes) row.push(document.note);
      return row;
    });
    out.push(`<h3>Paperwork<span class="tag">${e(AUTHOR_SUPPLIED)}</span></h3>${table(head, rows)}`);
  }

  // Files
  const files = entries.filter((entry) => entry.version === number);
  out.push(`<h3>Files in this folder</h3>`);
  out.push(
    `<table><thead><tr><th>File</th><th>What</th><th>Size</th><th>SHA-256</th><th>Recorded fingerprint</th></tr></thead><tbody>${files
      .map((entry) => {
        const status =
          entry.recorded === null
            ? `<span class="muted">None recorded</span>`
            : entry.recorded === entry.sha256
              ? `<span class="ok">Matches</span>`
              : `<span class="warn">Differs from the one recorded</span> <span class="hash">${e(hexOf(entry.recorded))}</span>`;
        const name = entry.path.slice(folder.length + 1);
        return `<tr><td><a href="${e(encodePath(entry.path))}">${e(name)}</a></td><td>${e(entry.label)}</td><td>${e(sizeOf(entry.bytes))}</td><td class="hash">${e(hexOf(entry.sha256))}</td><td>${status}</td></tr>`;
      })
      .join("")}</tbody></table>`,
  );
  const gone = missing.filter((item) => item.version === number);
  if (gone.length) {
    out.push(
      `<p class="small"><strong>Not in this browser any more:</strong></p><ul class="small">${gone
        .map(
          (item) =>
            `<li>${e(item.name)} (${e(item.label)})${item.recorded ? `, fingerprint recorded: <span class="hash">${e(hexOf(item.recorded))}</span>` : ""}</li>`,
        )
        .join("")}</ul>`,
    );
  }
  out.push(`</section>`);
  return out.join("\n");
}

function historySection(input: KitInput): string {
  const rows = input.history.map((entry) => [
    String(entry.seq),
    formatDateTime(entry.at),
    entry.summary,
    entry.recordHash ? hexOf(entry.recordHash) : "",
    hexOf(entry.hash),
  ]);
  return `<section id="history">
<h2>History</h2>
<p class="muted small">Every change the tracker recorded about this work, oldest first, by the computer's clock. Each entry in the tracker's history carries the fingerprint of the one before it, so a gap or an edit shows; this list is the part about this work, and a backup holds the whole chain.</p>
${rows.length ? table(["#", "When", "What", "Record fingerprint", "Entry fingerprint"], rows, -1, [3, 4]) : `<p class="muted">No history recorded.</p>`}
</section>`;
}

/** Statements about releases, deals and writing that the draft doesn't carry. */
function detailLines(version: Song): string[] {
  const lines: string[] = [];
  const writer = version.songwriter;
  if (writer) {
    const wrote = { words: "the words", music: "the music", both: "the words and music" }[writer.wrote];
    lines.push(`Wrote ${wrote}${writer.withCowriters ? ", with co-writers" : ""}`);
    const publisher = {
      publisher: "Has a publisher",
      self: "Self-published",
      unknown: "Publisher not known",
    }[writer.publisherMode];
    lines.push(publisher);
  }
  const producer = version.producer;
  if (producer) {
    if (producer.contributions.length) lines.push(`Production: ${producer.contributions.join(", ")}`);
    const deal = {
      share: "a share",
      points: "points",
      "flat-fee": "a flat fee",
      "work-for-hire": "work for hire",
      "not-agreed": "not agreed yet",
    }[producer.deal];
    lines.push(`Producer deal: ${deal}${producer.dealDetail ? ` (${producer.dealDetail})` : ""}`);
    if (producer.beatLicence) lines.push(`Beat licence: ${producer.beatLicence}`);
  }
  const performer = version.performer;
  if (performer) {
    lines.push(
      performer.setup === "band"
        ? `Performed by a band${performer.bandName ? `: ${performer.bandName}` : ""}`
        : "Performed solo",
    );
    if (performer.recordingOwner) lines.push(`Recording owned by ${performer.recordingOwner}`);
    lines.push(
      performer.released
        ? `Released${performer.releaseDate ? ` on ${formatDate(performer.releaseDate)}` : ""}`
        : "Not released yet",
    );
    if (performer.labelOrDistributor) lines.push(`Label or distributor: ${performer.labelOrDistributor}`);
    if (performer.isrc) lines.push(`ISRC: ${performer.isrc}`);
    if (performer.upc) lines.push(`UPC: ${performer.upc}`);
  }
  return lines;
}

/** An HTML table; `linkColumn` holds URLs to show as links, `hashColumns` use the monospace style. */
function table(head: string[], rows: string[][], linkColumn = -1, hashColumns: number[] = []): string {
  const e = escapeXml;
  const cell = (value: string, column: number) => {
    if (column === linkColumn && /^https:\/\//.test(value))
      return `<td><a href="${e(value)}" rel="noreferrer">${e(value)}</a></td>`;
    return `<td${hashColumns.includes(column) ? ' class="hash"' : ""}>${e(value)}</td>`;
  };
  return `<table><thead><tr>${head.map((label) => `<th>${e(label)}</th>`).join("")}</tr></thead><tbody>${rows
    .map((row) => `<tr>${row.map(cell).join("")}</tr>`)
    .join("")}</tbody></table>`;
}

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

function encodePath(path: string): string {
  return path.split("/").map(encodeURIComponent).join("/");
}

function sizeOf(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
