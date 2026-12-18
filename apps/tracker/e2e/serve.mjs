// SPDX-License-Identifier: Apache-2.0
// A minimal static server for the built tracker, for end-to-end tests.
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../dist/", import.meta.url));
const port = Number(process.env.PORT ?? 4317);
const types = { ".html": "text/html; charset=utf-8" };

createServer((request, response) => {
  const path = normalize(
    decodeURIComponent(new URL(request.url ?? "/", "http://localhost").pathname),
  ).replace(/^(\.\.[/\\])+/, "");
  const file = join(root, path === "/" ? "authoro-works-tracker.html" : path);
  if (!file.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) {
    response.writeHead(404).end("Not found");
    return;
  }
  response.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" });
  createReadStream(file).pipe(response);
}).listen(port, "127.0.0.1", () => console.log(`Serving ${root} on http://127.0.0.1:${port}`));
