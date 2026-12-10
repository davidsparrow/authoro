// SPDX-License-Identifier: Apache-2.0
// The four declared states must stay distinguishable in greyscale and print.
import { expect, test } from "@playwright/test";
import { DECLARATION_OPTIONS, SONG_ASPECTS } from "../src/model/aspects";
import { stampSvg } from "../src/stamps/render";

test("each stamp's four states are distinguishable in greyscale", async ({ page }, testInfo) => {
  test.skip(!testInfo.project.name.startsWith("chromium-http"), "One engine is enough for a pixel check.");
  await page.setContent("<!doctype html><body></body>");
  for (const aspect of SONG_ASPECTS) {
    const svgs = DECLARATION_OPTIONS.map((option) =>
      stampSvg(
        {
          shape: aspect.shape,
          colour: aspect.colour,
          fill: option.fill,
          sources: option.fill === "dashed" ? 0 : 1,
          title: aspect.label,
        },
        96,
      ),
    );
    // Draw each state, convert to greyscale, and compare every pair pixel by pixel.
    const differences = await page.evaluate(async (sources) => {
      const grey = async (svg: string) => {
        const image = new Image();
        image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 96;
        const context = canvas.getContext("2d")!;
        context.fillStyle = "#fff";
        context.fillRect(0, 0, 96, 96);
        context.drawImage(image, 0, 0, 96, 96);
        const { data } = context.getImageData(0, 0, 96, 96);
        const out: number[] = [];
        for (let index = 0; index < data.length; index += 4)
          out.push(0.299 * data[index]! + 0.587 * data[index + 1]! + 0.114 * data[index + 2]!);
        return out;
      };
      const images = await Promise.all(sources.map(grey));
      const result: number[] = [];
      for (let a = 0; a < images.length; a += 1) {
        for (let b = a + 1; b < images.length; b += 1) {
          let total = 0;
          for (let index = 0; index < images[a]!.length; index += 1)
            total += Math.abs(images[a]![index]! - images[b]![index]!);
          result.push(total / images[a]!.length);
        }
      }
      return result;
    }, svgs);
    // Mean absolute difference per pixel, on a 0–255 scale.
    for (const difference of differences)
      expect(difference, `${aspect.label} states too similar`).toBeGreaterThan(8);
  }
});
