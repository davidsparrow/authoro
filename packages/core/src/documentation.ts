/**
 * Documentation the author adds to a registered version: links to their own
 * documentation, and sources (where the work was made or sent). Displayed as
 * "Author supplied".
 *
 * 1.1 adds `sources` and lets an addition carry sources without links. Stored
 * 1.0 additions, which always have at least one link, stay valid.
 */

import { z } from "zod";
import { documentationLinksSchema } from "./links";
import { publicSourcesSchema } from "./sources";

export const DOCUMENTATION_SCHEMA = "authoro-documentation/1.1";

export const documentationSchema = z
  .object({
    links: documentationLinksSchema.default([]),
    sources: publicSourcesSchema.default([]),
  })
  .refine((value) => value.links.length + value.sources.length > 0, {
    message: "Add at least one link or source.",
  });

export type Documentation = z.infer<typeof documentationSchema>;
