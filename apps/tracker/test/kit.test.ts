// SPDX-License-Identifier: Apache-2.0
import { formatHash, sha256Hex } from "@authoro/core";
import { describe, expect, it } from "vitest";
import { buildKit, DEFAULT_KIT_OPTIONS, type KitInput, type KitOptions } from "../src/kit";
import type { Attribute, Media, OutsideDocument } from "../src/model/schema";
import { AT, sampleData, song } from "./fixtures";

const decoder = new TextDecoder();
const text = (bytes: Uint8Array | undefined) => decoder.decode(bytes);

const MEMO = new TextEncoder().encode("RIFF voice memo bytes");

async function input(
  options: KitOptions = DEFAULT_KIT_OPTIONS,
  extra: Partial<KitInput> = {},
): Promise<KitInput> {
  const data = await sampleData();
  const memoHash = formatHash(await sha256Hex(MEMO));
  const media: Media[] = [
    {
      id: "M-1",
      name: "first idea.wav",
      mediaType: "audio/wav",
      byteLength: MEMO.byteLength,
      contentHash: memoHash,
      textHash: null,
      addedAt: AT,
    },
    {
      id: "M-2",
      name: "licence.pdf",
      mediaType: "application/pdf",
      byteLength: 4,
      contentHash: memoHash,
      textHash: null,
      addedAt: AT,
    },
    {
      id: "M-3",
      name: "gone.wav",
      mediaType: "audio/wav",
      byteLength: 4,
      contentHash: memoHash,
      textHash: null,
      addedAt: AT,
    },
  ];
  const attributes: Attribute[] = [
    {
      id: "A-1",
      songId: "S-1",
      label: "Voice memo",
      type: "audio",
      text: "",
      mediaId: "M-1",
      sources: [
        { action: "stored", tool: "Dropbox", url: "https://www.dropbox.com/s/secret", date: "", note: "" },
      ],
      createdAt: AT,
      updatedAt: AT,
    },
    {
      id: "A-2",
      songId: "S-2",
      label: "Remix stem",
      type: "audio",
      text: "",
      mediaId: "M-3",
      sources: [],
      createdAt: AT,
      updatedAt: AT,
    },
  ];
  const documents: OutsideDocument[] = [
    {
      id: "D-1",
      songId: "S-1",
      company: "PRS",
      kind: "society",
      reference: "W-123",
      date: "2026-11-12",
      mediaId: "M-2",
      note: "Private note about the society",
      sources: [
        {
          action: "registered",
          tool: "PRS",
          url: "https://www.prsformusic.com/",
          date: "2026-11-12",
          note: "Source note",
        },
      ],
      createdAt: AT,
      updatedAt: AT,
    },
  ];
  const bytes: Record<string, Uint8Array> = { "M-1": MEMO, "M-2": new Uint8Array([1, 2, 3, 4]) };
  return {
    generatedAt: AT,
    preparedBy: "Sam Rivera",
    versions: [
      data.songs[0]!,
      song("S-2", {
        title: "Paper Lanterns",
        firstVersionId: "S-1",
        versionKind: "remix",
        versionNote: "<b>club</b> mix",
      }),
    ],
    people: new Map(
      data.people.map((person) => [person.id, { ...person, notes: "Private note about a person" }]),
    ),
    contributors: data.contributors,
    attributes,
    documents,
    media: new Map(media.map((record) => [record.id, record])),
    history: [],
    options,
    fileBytes: async (id) => bytes[id],
    splitSheetHtml: (version) => `<p>Split sheet for ${version.id}</p>`,
    ...extra,
  };
}

describe("buildKit", () => {
  it("puts the summary first and one numbered folder per version", async () => {
    const kit = await buildKit(await input());
    const paths = Object.keys(kit.files);
    expect(paths.slice(0, 4)).toEqual(["index.html", "README.txt", "fingerprints.txt", "manifest.json"]);
    expect(paths).toContain("versions/1-first-version/split-sheet.html");
    expect(paths).toContain("versions/1-first-version/splitmark.svg");
    expect(paths).toContain("versions/1-first-version/authoro-draft.json");
    expect(paths).toContain("versions/1-first-version/lyrics.txt");
    expect(paths).toContain("versions/1-first-version/files/first idea.wav");
    expect(paths).toContain("versions/1-first-version/files/licence.pdf");
    expect(paths).toContain("versions/2-remix/split-sheet.html");
    expect(kit.fileName).toBe("paper-lanterns-authoro-kit.zip");
  });

  it("fingerprints every other file, in the format shasum checks", async () => {
    const kit = await buildKit(await input());
    const lines = text(kit.files["fingerprints.txt"]).trim().split("\n");
    const listed = lines.map((line) => line.split("  ")[1]);
    expect(listed.sort()).toEqual(
      Object.keys(kit.files)
        .filter((path) => path !== "fingerprints.txt" && path !== "manifest.json")
        .sort(),
    );
    for (const line of lines) {
      const [hex, path] = line.split("  ");
      expect(hex).toBe(await sha256Hex(kit.files[path!]!));
    }
  });

  it("says whether each file still matches the fingerprint the tracker recorded", async () => {
    const kit = await buildKit(await input());
    const memo = kit.manifest.files.find((file) => file.path.endsWith("first idea.wav"))!;
    expect(memo.recorded).toBe(memo.sha256);
    const licence = kit.manifest.files.find((file) => file.path.endsWith("licence.pdf"))!;
    expect(licence.recorded).not.toBe(licence.sha256);
    const lyrics = kit.manifest.files.find((file) => file.path.endsWith("lyrics.txt"))!;
    expect(lyrics.recorded).toBe(lyrics.sha256);
    const index = text(kit.files["index.html"]);
    expect(index).toContain("Matches");
    expect(index).toContain("Differs from the one recorded");
  });

  it("lists files this browser no longer holds", async () => {
    const kit = await buildKit(await input());
    expect(kit.manifest.missing).toEqual([
      expect.objectContaining({ version: 2, name: "gone.wav", label: "Remix stem" }),
    ]);
    expect(text(kit.files["index.html"])).toContain("Not in this browser any more");
  });

  it("leaves out notes and storage links unless asked", async () => {
    const plain = text((await buildKit(await input())).files["index.html"]);
    for (const secret of [
      "Private note about the society",
      "Private note about a person",
      "Source note",
      "dropbox.com/s/secret",
    ]) {
      expect(plain).not.toContain(secret);
    }
    const full = text((await buildKit(await input({ notes: true, storage: true }))).files["index.html"]);
    for (const secret of [
      "Private note about the society",
      "Private note about a person",
      "Source note",
      "dropbox.com/s/secret",
    ]) {
      expect(full).toContain(secret);
    }
  });

  it("says who said what, and that it isn't a legal document", async () => {
    const kit = await buildKit(await input());
    const readme = text(kit.files["README.txt"]);
    expect(readme).toContain("Author supplied");
    expect(readme).toContain("shasum -a 256 -c fingerprints.txt");
    expect(readme).toContain("isn't a registration, a contract or legal advice");
    expect(text(kit.files["index.html"])).toContain("clock of the computer");
    expect(kit.manifest.label).toBe("Author supplied");
  });

  it("escapes what people typed", async () => {
    const index = text((await buildKit(await input())).files["index.html"]);
    expect(index).not.toContain("<b>club</b>");
    expect(index).toContain("&#60;b&#62;club&#60;/b&#62;");
  });
});
