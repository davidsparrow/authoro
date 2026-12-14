/**
 * Sources: where a work, or one file of it, was made, kept or sent.
 *
 * An author can say which tool, platform or company something passed through
 * ("Mastered with LANDR", "Registered with BMI", "Stored at Dropbox") and link
 * back to it. Each source is the author's own statement, shown as "Author
 * supplied". Authoro never fetches, checks or monitors the link.
 *
 * Storage is owner-only. A share link to a file or folder often opens it for
 * anyone who has the link, so a public record never shows a "Stored at"
 * source; only its owner sees it.
 */

import { z } from "zod";
import { hasHiddenCharacters, MAX_LINK_URL_LENGTH, parseDocumentationUrl } from "./links";

/** What happened at a source, in the order an author is likely to need them. */
export const SOURCE_ACTIONS = {
  made: { label: "Made with", ownerOnly: false },
  recorded: { label: "Recorded with", ownerOnly: false },
  edited: { label: "Edited with", ownerOnly: false },
  mixed: { label: "Mixed with", ownerOnly: false },
  mastered: { label: "Mastered with", ownerOnly: false },
  licensed: { label: "Licensed from", ownerOnly: false },
  distributed: { label: "Distributed through", ownerOnly: false },
  registered: { label: "Registered with", ownerOnly: false },
  published: { label: "Published on", ownerOnly: false },
  stored: { label: "Stored at", ownerOnly: true },
  other: { label: "See also", ownerOnly: false },
} as const satisfies Record<string, { label: string; ownerOnly: boolean }>;

export type SourceAction = keyof typeof SOURCE_ACTIONS;
export const SOURCE_ACTION_IDS = Object.keys(SOURCE_ACTIONS) as [SourceAction, ...SourceAction[]];
export const sourceActionSchema = z.enum(SOURCE_ACTION_IDS);

export const MAX_SOURCES = 10;
export const MAX_SOURCE_TOOL_LENGTH = 80;
export const MAX_SOURCE_NOTE_LENGTH = 300;

const visibleText = (max: number, what: string) =>
  z
    .string()
    .trim()
    .max(max, `${what} can be at most ${max} characters.`)
    .refine((value) => !hasHiddenCharacters(value), `${what} can't contain control characters.`);

export const sourceSchema = z.object({
  action: sourceActionSchema,
  /** The tool, platform or company, as the author names it: "LANDR", "BMI", "My studio drive". */
  tool: visibleText(MAX_SOURCE_TOOL_LENGTH, "The name").pipe(
    z.string().min(1, "Name the tool, platform or company."),
  ),
  /** A way back to it: `https://` on a public domain, the same rule as documentation links. */
  url: z
    .string()
    .trim()
    .max(MAX_LINK_URL_LENGTH, `Links can be at most ${MAX_LINK_URL_LENGTH} characters.`)
    .refine(
      (value) => parseDocumentationUrl(value) !== null,
      "Use a full https:// address on a public domain, e.g. https://example.com/my-track.",
    )
    .optional(),
  /** When it happened, `YYYY-MM-DD`. */
  date: z.iso.date("Use a date like 2026-12-13.").optional(),
  /** Anything else worth knowing, such as the folder on a drive. */
  note: visibleText(MAX_SOURCE_NOTE_LENGTH, "The note").optional(),
});

export type Source = z.infer<typeof sourceSchema>;

export const sourcesSchema = z.array(sourceSchema).max(MAX_SOURCES, `Add at most ${MAX_SOURCES} sources.`);

/**
 * Sources that may go on a record anyone can read: owner-only ones, such as
 * "Stored at", are refused rather than dropped, so nothing the author typed
 * disappears without a word.
 */
export const publicSourcesSchema = sourcesSchema.superRefine((sources, ctx) => {
  sources.forEach((source, index) => {
    if (SOURCE_ACTIONS[source.action].ownerOnly) {
      ctx.addIssue({
        code: "custom",
        path: [index, "action"],
        message: `"${SOURCE_ACTIONS[source.action].label}" sources are kept private, so they can't go on a public record.`,
      });
    }
  });
});

/** "Mastered with LANDR". */
export function describeSource(source: Pick<Source, "action" | "tool">): string {
  return `${SOURCE_ACTIONS[source.action].label} ${source.tool}`;
}

/** Whether only the owner may ever see this source. */
export function isOwnerOnly(source: Pick<Source, "action">): boolean {
  return SOURCE_ACTIONS[source.action].ownerOnly;
}

/** The sources a public record may show: everything except storage. */
export function publicSources<T extends Pick<Source, "action">>(sources: readonly T[]): T[] {
  return sources.filter((source) => !isOwnerOnly(source));
}
