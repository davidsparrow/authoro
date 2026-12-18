// SPDX-License-Identifier: Apache-2.0
import { defineConfig } from "astro/config";

// A static site on GitHub Pages, which can't send headers, so the content
// security policy goes in a <meta> element. Astro adds the hashes for its own
// scripts and styles. The site loads nothing from anywhere else.
export default defineConfig({
  site: "https://authoro.net",
  output: "static",
  trailingSlash: "always",
  // The Works Tracker was the Song Tracker until December 2026. Old links keep working.
  redirects: { "/song-tracker/": "/works-tracker/" },
  build: { format: "directory", inlineStylesheets: "never" },
  devToolbar: { enabled: false },
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        "img-src 'self' data:",
        "font-src 'self'",
        "media-src 'self'",
        "connect-src 'none'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'none'",
      ],
    },
  },
});
