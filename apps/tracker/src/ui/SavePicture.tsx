// SPDX-License-Identifier: Apache-2.0
/** Saves a song's SplitMark as a picture. It's drawn on this device, and nothing is sent anywhere. */
import { describeSplitMark, splitMarkSvg, type Drawing, type Theme } from "@authoro/splitmark";
import { useState } from "preact/hooks";
import { slug } from "../kit";
import type { Contributor, Song } from "../model/schema";
import { AUTHOR_SUPPLIED, markFor, pictureMark } from "../model/splitmark";
import { useAction, useSaved, useStore } from "./app-state";
import { Choices } from "./components";
import { downloadBlob } from "./download";

const PICTURE_SIZE = 1200;

/** Draws an SVG onto a canvas and returns it as a PNG, with nothing behind it. */
async function pngOf(svg: string, size: number): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const image = new Image(size, size);
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    canvas.getContext("2d")!.drawImage(image, 0, 0, size, size);
    return await new Promise((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("This browser couldn't make the picture."))),
        "image/png",
      ),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function SavePicture({ song, contributors }: { song: Song; contributors: Contributor[] }) {
  const { store, data } = useStore();
  const action = useAction();
  const [theme, setTheme] = useState<Theme>("light");
  const [background, setBackground] = useState<"plate" | "clear">("plate");
  const [drawing, setDrawing] = useState<Exclude<Drawing, "strips">>("initials");
  const [showShares, setShowShares] = useSaved(song.showShares, (on) =>
    action.run(() =>
      store.updateSong(
        { ...song, showShares: on },
        `${on ? "Turned on" : "Turned off"} shares on pictures of the SplitMark for "${song.title}"`,
      ),
    ),
  );
  const mark = pictureMark(song, contributors);
  const full = markFor(song, contributors);
  const nothingToShow = full.song === null && full.recording === null;

  const picture = (size: number, id: string) =>
    splitMarkSvg(mark, {
      id,
      theme,
      drawing,
      plate: background === "plate",
      size,
      title: `SplitMark for "${song.title}"`,
      description: `${describeSplitMark(mark)} ${AUTHOR_SUPPLIED} by ${data.profile?.displayName ?? "the artist"}.`,
    });
  const save = (format: "png" | "svg") =>
    action.run(async () => {
      const now = new Date();
      const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
        .map((part) => String(part).padStart(2, "0"))
        .join("-");
      const look = background === "clear" ? `${theme}-clear` : theme;
      const svg = picture(PICTURE_SIZE, "splitmark");
      const blob =
        format === "svg" ? new Blob([svg], { type: "image/svg+xml" }) : await pngOf(svg, PICTURE_SIZE);
      downloadBlob(blob, `${slug(song.title, "song")}-splitmark-${look}-${day}.${format}`);
    });

  return (
    <details class="guide" data-testid="save-picture">
      <summary>Save it as a picture</summary>
      <div class="picture">
        <div
          class={`picture-preview ${theme}`}
          data-testid="picture-preview"
          dangerouslySetInnerHTML={{ __html: picture(200, "splitmark-preview") }}
        />
        <div class="stack">
          <Choices
            legend="Colour"
            name="pictureTheme"
            inline
            value={theme}
            onChange={setTheme}
            options={[
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
            ]}
          />
          <Choices
            legend="Background"
            name="pictureBackground"
            inline
            value={background}
            onChange={setBackground}
            options={[
              { value: "plate", label: "Solid" },
              { value: "clear", label: "Clear, for plain artwork" },
            ]}
          />
          <Choices
            legend="Beside each strip"
            name="pictureDrawing"
            inline
            value={drawing}
            onChange={setDrawing}
            options={[
              { value: "initials", label: "Initials, best when small" },
              { value: "icons", label: "Icons" },
              { value: "words", label: "Icons and words" },
            ]}
          />
          <label class="choice">
            <input
              type="checkbox"
              name="showShares"
              checked={showShares}
              onChange={(event) => setShowShares((event.target as HTMLInputElement).checked)}
            />
            <span>
              Show how the song and the recording are shared
              <small>
                {nothingToShow
                  ? "There's nothing to show yet: the shares aren't complete."
                  : "Off, the bottom two strips are dotted and their boxes are empty."}
              </small>
            </span>
          </label>
          <div class="row">
            <button type="button" class="primary" disabled={action.busy} onClick={() => void save("png")}>
              Save as PNG
            </button>
            <button type="button" disabled={action.busy} onClick={() => void save("svg")}>
              Save as SVG
            </button>
          </div>
          {action.error && <p class="error-text">{action.error}</p>}
        </div>
      </div>
      <p class="notice warn" data-testid="store-cover-note">
        <strong>Keep it off the cover you send to stores.</strong> Apple's rules say cover art mustn't contain
        advertising, and give logos as an example, so a release could be turned down. Use it on your website,
        social posts and printed sheets.
      </p>
      <p class="small muted">
        A saved picture doesn't change when your answers do. If they change, save a new one. The date is in
        the file's name.
      </p>
    </details>
  );
}
