// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from "vitest";
import { sectionsFor } from "../src/model/lenses";
import { song } from "./fixtures";

const shared = ["overview", "people", "materials", "documents", "links", "versions", "history"];

describe("sections by lens", () => {
  it("show everyone the shared sections", () => {
    for (const lenses of [["songwriter"], ["producer"], ["performer"]] as const) {
      const visible = sectionsFor(song("S-1", { lenses: [...lenses] })).visible;
      for (const section of shared) expect(visible.has(section as never)).toBe(true);
    }
  });

  it("never show a songwriter the recording, production or release sections", () => {
    const sections = sectionsFor(song("S-1", { lenses: ["songwriter"] }));
    expect(sections.visible.has("composition")).toBe(true);
    expect(sections.visible.has("samples")).toBe(true);
    expect(sections.society).toBe("full");
    for (const hidden of ["recording", "production", "release"])
      expect(sections.visible.has(hidden as never)).toBe(false);
    expect(sections.compositionShares).toBe(true);
    expect(sections.masterShares).toBe(false);
  });

  it("show a producer composition only if they wrote", () => {
    const producer = {
      contributions: ["beat" as const],
      wroteMusic: false,
      deal: "points" as const,
      dealDetail: "",
      beatLicence: "",
    };
    const didNot = sectionsFor(song("S-1", { lenses: ["producer"], producer }));
    expect(didNot.visible.has("composition")).toBe(false);
    expect(didNot.visible.has("society")).toBe(false);
    expect(didNot.visible.has("production")).toBe(true);
    expect(didNot.visible.has("recording")).toBe(true);
    const did = sectionsFor(
      song("S-1", { lenses: ["producer"], producer: { ...producer, wroteMusic: true } }),
    );
    expect(did.visible.has("composition")).toBe(true);
    expect(did.society).toBe("full");
  });

  it("show a performer recording, release and neighbouring rights only", () => {
    const sections = sectionsFor(song("S-1", { lenses: ["performer"] }));
    expect(sections.visible.has("recording")).toBe(true);
    expect(sections.visible.has("release")).toBe(true);
    expect(sections.society).toBe("neighbouring");
    for (const hidden of ["composition", "production", "samples"])
      expect(sections.visible.has(hidden as never)).toBe(false);
  });

  it("give representatives samples, society and release on top of their client's lens", () => {
    const representation = {
      preparedById: "P-MGR",
      clientId: "P-SAM",
      capacity: "manager" as const,
      company: "",
    };
    const sections = sectionsFor(song("S-1", { lenses: ["songwriter"], representation }));
    expect(sections.visible.has("release")).toBe(true);
    expect(sections.visible.has("samples")).toBe(true);
    expect(sections.society).toBe("full");
    expect(sections.visible.has("production")).toBe(false);
  });

  it("show both share columns when a second lens is added on purpose", () => {
    const sections = sectionsFor(song("S-1", { lenses: ["songwriter", "performer"] }));
    expect(sections.compositionShares).toBe(true);
    expect(sections.masterShares).toBe(true);
  });
});
