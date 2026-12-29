// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from "vitest";
import { earlierAnswers, workedOn } from "../src/model/earlier-answers";
import { markFor, partsForLens, pictureMark, shareColumns } from "../src/model/splitmark";
import { splitMarkSheetSvg } from "../src/splitmark-sheet";
import { AT, contributor, song } from "./fixtures";

const said = <T extends string>(answer: T) => ({ answer, declaredBy: "P-SAM", declaredAt: AT });
const level = <T extends string>(value: T) => ({ level: value, declaredBy: "P-SAM", declaredAt: AT });
const agreed = { declaredBy: "P-SAM", declaredAt: AT };
const two = (compositionShare: number | null, masterShare: number | null = null) => [
  contributor("C-1", "S-1", "P-SAM", { compositionShare: 6000 }),
  contributor("C-2", "S-1", "P-JO", { compositionShare, masterShare }),
];

describe("a song's SplitMark", () => {
  it("shows only levels someone picked, and never an old answer as a level", () => {
    const old = song("S-1", { aspects: { lyrics: said("manual"), production: said("ai-assisted") } });
    expect(markFor(old, []).parts).toEqual({});
    expect(markFor({ ...old, levels: { lyrics: level("none") } }, []).parts).toEqual({ lyrics: "none" });
  });

  it("draws shares only when nobody's is blank and they total exactly 100.00", () => {
    expect(markFor(song("S-1"), two(4000)).song).toEqual({ shares: [0.6, 0.4], agreed: false });
    for (const short of [3999, 4001, null]) expect(markFor(song("S-1"), two(short)).song).toBeNull();
    expect(markFor(song("S-1"), two(4000)).recording).toBeNull();
    expect(markFor(song("S-1"), []).song).toBeNull();
  });

  it("carries the tick for each strip on its own", () => {
    const mark = markFor(song("S-1", { agreed: { compositionShare: agreed, masterShare: null } }), two(4000));
    expect(mark.song?.agreed).toBe(true);
  });

  it("hides shares from a picture unless they're turned on for the song", () => {
    const record = song("S-1", { agreed: { compositionShare: agreed, masterShare: null } });
    expect(pictureMark(record, two(4000))).toMatchObject({ song: null, recording: null });
    expect(pictureMark({ ...record, showShares: true }, two(4000)).song?.shares).toEqual([0.6, 0.4]);
  });

  it("shows a share column the person's part doesn't call for once it has a share in it", () => {
    expect(shareColumns(song("S-1"), two(4000))).toEqual(["compositionShare"]);
    expect(shareColumns(song("S-1"), two(4000, 100))).toEqual(["compositionShare", "masterShare"]);
  });

  it("asks a producer about the instruments and the production apart", () => {
    const producer = {
      contributions: ["mix" as const],
      wroteMusic: false,
      deal: "not-agreed" as const,
      dealDetail: "",
      beatLicence: "",
    };
    expect(partsForLens("producer", song("S-1", { producer }))).toEqual(["pro"]);
    expect(
      partsForLens("producer", song("S-1", { producer: { ...producer, contributions: ["beat"] } })),
    ).toEqual(["instruments", "pro"]);
  });
});

describe("answers from before SplitMark", () => {
  it("keep their words, and stand beside every strip they cover", () => {
    const record = song("S-1", {
      aspects: { production: said("ai-generated-sections"), vocals: said("not-stated") },
    });
    expect(earlierAnswers(record)).toEqual([
      {
        aspect: "production",
        part: "Instruments and production",
        covers: ["instruments", "pro"],
        label: "Contains AI-generated sections",
        declaredBy: "P-SAM",
        declaredAt: AT,
        replaced: false,
      },
    ]);
  });

  it("are replaced only when every strip they cover has a level", () => {
    const aspects = { production: said("ai-assisted") };
    const one = song("S-1", { aspects, levels: { instruments: level("little") } });
    expect(earlierAnswers(one)[0]!.replaced).toBe(false);
    const both = { ...one, levels: { ...one.levels, pro: level("none") } };
    expect(earlierAnswers(both)[0]!.replaced).toBe(true);
  });

  it("leave people's old parts in the old words until parts are picked", () => {
    expect(workedOn({ parts: null, aspects: ["production"] })).toBe("Instruments and production");
    expect(workedOn({ parts: ["pro"], aspects: ["production"] })).toBe("Production, mix and master");
  });
});

describe("the SplitMark sheet", () => {
  it("says each strip in words, escapes what people typed, and shows no percentage", () => {
    const svg = splitMarkSheetSvg({
      title: "<b>Lanterns</b>",
      subtitle: "Remix",
      preparedBy: "Sam & Jo",
      date: "29 December 2026",
      mark: { parts: { lyrics: "very-little" }, song: { shares: [0.6, 0.4], agreed: true }, recording: null },
      earlier: ["Music: AI-assisted (declared by Sam Rivera)"],
    });
    expect(svg).toContain("AI involvement declared as very little");
    expect(svg).toContain("Not declared");
    expect(svg).toContain("Shared by 2 people. Marked as agreed by everyone");
    expect(svg).toContain("Shares not complete");
    expect(svg).toContain("Music: AI-assisted");
    expect(svg).toContain("&#60;b&#62;Lanterns");
    expect(svg).toContain("Sam &#38; Jo");
    expect(svg.replace(/(width|height)="100%"/g, "")).not.toMatch(/\d\s*%/);
  });
});
