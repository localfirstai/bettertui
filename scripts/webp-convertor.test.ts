import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { convertSvgToWebp, convertToWebp } from "./webp-convertor";

const TMP_DIR = join(import.meta.dirname, ".tmp-webp-convertor-test");

/** Root element carries explicit pixel width/height (required for exact raster). */
const SVG_1600X900 =
  `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900">` +
  `<rect width="1600" height="900" fill="#F1ECE4"/>` +
  `<rect x="160" y="90" width="1280" height="720" fill="none" stroke="#D97706" stroke-width="24"/>` +
  "</svg>";

const SVG_SQUARE =
  `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000" viewBox="0 0 1000 1000">` +
  `<rect width="1000" height="1000" fill="#23272F"/>` +
  `<circle cx="500" cy="500" r="380" fill="#0D9488"/>` +
  "</svg>";

beforeAll(async () => {
  sharp.cache(false);
  await rm(TMP_DIR, { recursive: true, force: true, maxRetries: 5 });
  await mkdir(TMP_DIR, { recursive: true });
});

afterAll(async () => {
  await rm(TMP_DIR, { recursive: true, force: true, maxRetries: 5 });
});

describe("convertSvgToWebp", () => {
  it("rasterises at the intrinsic SVG size without density scaling", async () => {
    const out = join(TMP_DIR, "intrinsic.webp");
    const result = await convertSvgToWebp({ svg: SVG_1600X900, outputPath: out });
    expect(result.skipped).toBe(false);
    expect(result.width).toBe(1600);
    expect(result.height).toBe(900);
    const metadata = await sharp(out).metadata();
    expect(metadata.format).toBe("webp");
  });

  it("cover-crops to exact target dimensions", async () => {
    const out = join(TMP_DIR, "cropped.webp");
    const result = await convertSvgToWebp({
      svg: SVG_SQUARE,
      outputPath: out,
      width: 1600,
      height: 900,
      quality: 90,
    });
    expect(result.width).toBe(1600);
    expect(result.height).toBe(900);
  });

  it("skips a matching existing output and re-encodes on overwrite", async () => {
    const out = join(TMP_DIR, "reuse.webp");
    const options = { svg: SVG_1600X900, outputPath: out, width: 1600, height: 900, quality: 90 };
    const first = await convertSvgToWebp(options);
    expect(first.skipped).toBe(false);
    const second = await convertSvgToWebp(options);
    expect(second.skipped).toBe(true);
    expect(second.bytes).toBe(first.bytes);
    const third = await convertSvgToWebp({ ...options, overwrite: true });
    expect(third.skipped).toBe(false);
  });

  it("re-encodes instead of skipping when target dimensions change", async () => {
    const out = join(TMP_DIR, "dims-change.webp");
    await convertSvgToWebp({
      svg: SVG_1600X900,
      outputPath: out,
      width: 1600,
      height: 900,
      quality: 90,
    });
    const resized = await convertSvgToWebp({
      svg: SVG_1600X900,
      outputPath: out,
      width: 800,
      height: 450,
      quality: 90,
    });
    expect(resized.skipped).toBe(false);
    expect(resized.width).toBe(800);
    expect(resized.height).toBe(450);
  });

  it("defaults to lossless when no quality is given", async () => {
    const out = join(TMP_DIR, "lossless.webp");
    const result = await convertSvgToWebp({ svg: SVG_SQUARE, outputPath: out });
    expect(result.skipped).toBe(false);
    expect(result.width).toBe(1000);
    expect(result.height).toBe(1000);
    const metadata = await sharp(out).metadata();
    expect(metadata.format).toBe("webp");
  });

  it("converts .svg files through convertToWebp", async () => {
    const source = join(TMP_DIR, "source.svg");
    await writeFile(source, SVG_1600X900);
    const out = join(TMP_DIR, "from-file.webp");
    const result = await convertToWebp({ inputPath: source, outputPath: out });
    expect(result.skipped).toBe(false);
    expect(result.width).toBe(1600);
    expect(result.height).toBe(900);
  });
});
