# @authoro/splitmark

The SplitMark: seven strips that show what an artist declared about AI in each part of a song, and how the song and the recording are shared. This package is the one drawing of it. The Works Tracker and authoro.net both use it, so the mark looks the same everywhere.

It turns plain values into an SVG string and a sentence for a screen reader. It has no dependencies beyond `@authoro/core` (for the words of the seven levels), touches no page and makes no requests.

- `splitMarkContent` gives the mark's inner SVG, on a 240-unit square, for a page that sets its own colours.
- `splitMarkSvg` gives a whole picture, light or dark, with its plate or clear.
- `drawingFor` picks the drawing for a size: words from 150 px, icons from 64, initials from 36, strips alone below that.
- `describeSplitMark` says the same thing in words.

What a strip may show is a product rule: see `AGENTS.md`. A level is always one the artist picked from the list, and no percentage or combined figure is ever shown or read out. The Authoro name and seal are trademarks (`TRADEMARKS.md`).
