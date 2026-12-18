// SPDX-License-Identifier: Apache-2.0
import { createHash } from "node:crypto";
import preact from "@preact/preset-vite";
import { defineConfig, type Plugin } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

/**
 * Finishes the single file: names it for what it is, and adds a Content
 * Security Policy that allows only the inlined script (by its hash), inline
 * styles and data/blob media. connect-src 'none' means the page cannot send
 * anything anywhere. Added at build time only, so the dev server still works.
 */
function finalizeHtml(fileName: string): Plugin {
  return {
    name: "authoro-finalize-html",
    apply: "build",
    enforce: "post",
    generateBundle: {
      // After vite-plugin-singlefile has inlined the script.
      order: "post",
      handler(_options, bundle) {
        const html = bundle["index.html"];
        if (!html || html.type !== "asset" || typeof html.source !== "string") return;
        const hashes = [...html.source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(
          (match) =>
            `'sha256-${createHash("sha256")
              .update(match[1] ?? "")
              .digest("base64")}'`,
        );
        const policy = [
          "default-src 'none'",
          `script-src ${hashes.join(" ")}`,
          "style-src 'unsafe-inline'",
          "img-src data: blob:",
          "media-src data: blob:",
          "font-src data:",
          "connect-src 'none'",
          "form-action 'none'",
          "base-uri 'none'",
        ].join("; ");
        html.source = html.source.replace(
          '<meta charset="utf-8" />',
          `<meta charset="utf-8" />\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`,
        );
        html.fileName = fileName;
      },
    },
  };
}

// One self-contained HTML file: scripts, styles, fonts and images inlined.
export default defineConfig({
  base: "./",
  plugins: [
    preact({ devToolsEnabled: false, prefreshEnabled: false }),
    viteSingleFile({ removeViteModuleLoader: true }),
    finalizeHtml("authoro-works-tracker.html"),
  ],
  build: {
    target: "es2022",
    assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    cssCodeSplit: false,
    modulePreload: false,
    reportCompressedSize: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});
