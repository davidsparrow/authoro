// SPDX-License-Identifier: Apache-2.0
/**
 * zod, set up for the tracker's content security policy. When eval is allowed,
 * zod compiles faster object parsers with `new Function`, and it tries that
 * once to find out. The policy forbids eval, so the try fails safely, but the
 * browser still reports it as a violation in the console. `jitless` skips it.
 * zod decides when a schema is built, so main.tsx imports this module first,
 * before @authoro/core builds its schemas. Import `z` from here, not "zod".
 */
import { z } from "zod";

z.config({ jitless: true });

export { z };
