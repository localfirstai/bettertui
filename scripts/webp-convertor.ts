/**
 * Converts images to WebP using sharp (libwebp) and generates the blog
 * asset set from a single source image.
 *
 * Two modes:
 *
 * 1. Plain conversion — any raster image (png, jpg, jpeg, tif, gif, avif,
 *    heic) to WebP. Lossless by default: pixel-identical output,
 *    `effort: 6` = libwebp's best lossless encoder. Optional resize
 *    (width + height, cover-crop) for inline visuals.
 *
 * 2. Blog mode (`--for-blog <slug>`) — one source image → the four
 *    mandatory assets from `.opencode/commands/blogs-image-generation.md`:
 *    `<slug>-cover.webp` 1600×900, `<slug>-thumbnail.webp` 800×450,
 *    `<slug>-og.webp` 1200×630, `<slug>-twitter.webp` 1200×628.
 *    Written to `public/blogs/<slug>/`. Lossy q90 by default (assets are
 *    downscaled/cropped derivatives); `--lossy` overrides the quality,
 *    `--lossless` forces pixel-exact output.
 *
 * SVG sources — `.svg` files convert in plain mode like any raster, and
 * `convertSvgToWebp` rasterises inline SVG markup (it encodes the archived
 * read cover masters in `public/reads/svg-const-file.ts`). libvips renders
 * SVG at the intrinsic size declared on the root element, so that element
 * must carry exact pixel width/height. sharp's `density` option is never
 * set: it scales the whole canvas (density 150 turned a 1600×900 canvas
 * into 3333×1875).
 *
 * Every encoded file is verified after writing: format must be WebP and,
 * when dimensions are given, they must match exactly. Sources are decoded
 * and re-encoded — never extension-renamed. EXIF orientation is baked in
 * via auto-rotate. Animated sources (multi-page gif) become animated WebP
 * in plain mode. Files sharp cannot decode are reported and skipped.
 *
 * Usage:
 *   bun run scripts/webp-convertor.ts <path> [morePaths...] [options]
 *
 * Plain-mode options:
 *   --width <n>       resize width (requires --height; cover-crop)
 *   --height <n>      resize height (requires --width)
 *   --lossy <1-100>   lossy WebP with the given quality (default: lossless)
 *   --out <dir>       write outputs under this dir (dir inputs keep structure)
 *   --overwrite       re-encode even if the .webp output already exists
 *   --remove-source   delete the original file after a successful encode
 *
 * Blog mode:
 *   --for-blog <slug> generate the 4-asset set from ONE input file
 *   --lossy <1-100>   asset quality (default 90)
 *   --lossless        force lossless assets
 *   --out <dir>       asset dir (default: public/blogs/<slug>)
 */

import { access, mkdir, readdir, readFile, stat, unlink } from "node:fs/promises";
import { dirname, extname, join, relative, resolve } from "node:path";
import sharp from "sharp";

const APP_ROOT = resolve(import.meta.dirname, "..");

/** Formats accepted as conversion sources (raster images plus SVG markup). */
const SOURCE_EXTENSIONS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".tif",
  ".tiff",
  ".gif",
  ".avif",
  ".heic",
  ".heif",
  ".svg",
]);

const OUTPUT_EXTENSION = ".webp";

/** 6 = slowest, best-compressing libwebp effort for both modes. */
const ENCODER_EFFORT = 6;

/** Files encoded in parallel; sharp already saturates cores reasonably. */
const CONCURRENCY = 8;

/** Default quality for blog assets (visually transparent, small). */
const BLOG_DEFAULT_QUALITY = 90;

/**
 * Mandatory blog asset dimensions, per
 * `.opencode/commands/blogs-image-generation.md`.
 */
export const BLOG_IMAGE_SIZES = {
  cover: { width: 1600, height: 900 },
  thumbnail: { width: 800, height: 450 },
  og: { width: 1200, height: 630 },
  twitter: { width: 1200, height: 628 },
  inline: { width: 1600, height: 1000 },
} as const;

export interface ConvertToWebpOptions {
  inputPath: string;
  outputPath: string;
  /** Target width; requires height. Cover-crops to the exact size. */
  width?: number;
  /** Target height; requires width. Cover-crops to the exact size. */
  height?: number;
  /** Lossy quality 1-100. Ignored when lossless is true. */
  quality?: number;
  /** Force pixel-exact lossless output. Default: true unless quality is given. */
  lossless?: boolean;
  /** Encode every frame of multi-page sources (plain conversion only). */
  animated?: boolean;
  /** Re-encode when the output already exists. Default: false. */
  overwrite?: boolean;
}

export interface ConvertToWebpResult {
  outputPath: string;
  bytes: number;
  width: number;
  height: number;
  skipped: boolean;
}

export interface BlogAssetResult {
  asset: keyof typeof BLOG_IMAGE_SIZES;
  filename: string;
  bytes: number;
}

interface CliOptions {
  lossyQuality: number | null;
  forceLossless: boolean;
  width: number | null;
  height: number | null;
  outDir: string | null;
  forBlogSlug: string | null;
  overwrite: boolean;
  removeSource: boolean;
}

interface CollectedFile {
  source: string;
  /** Directory inputs keep their structure under --out relative to this. */
  root: string;
}

interface FileResult {
  source: string;
  output: string;
  status: "converted" | "skipped" | "failed";
  sourceBytes: number;
  outputBytes: number;
  error?: string;
}

/**
 * Parses CLI arguments into paths and options.
 * @param argv Raw arguments after the script name.
 * @returns Parsed options plus the input paths.
 * @throws When an option value is missing, invalid, or conflicting.
 */
function parseArgs(argv: string[]): { paths: string[]; options: CliOptions } {
  const paths: string[] = [];
  const options: CliOptions = {
    lossyQuality: null,
    forceLossless: false,
    width: null,
    height: null,
    outDir: null,
    forBlogSlug: null,
    overwrite: false,
    removeSource: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    switch (arg) {
      case "--lossy": {
        const value = Number(argv[++i]);
        if (!Number.isInteger(value) || value < 1 || value > 100) {
          throw new Error("--lossy expects an integer between 1 and 100");
        }
        options.lossyQuality = value;
        break;
      }
      case "--lossless":
        options.forceLossless = true;
        break;
      case "--width":
      case "--height": {
        const value = Number(argv[++i]);
        if (!Number.isInteger(value) || value < 1) {
          throw new Error(`${arg} expects a positive integer`);
        }
        if (arg === "--width") options.width = value;
        else options.height = value;
        break;
      }
      case "--out": {
        const value = argv[++i];
        if (!value) throw new Error("--out expects a directory path");
        options.outDir = resolve(value);
        break;
      }
      case "--for-blog": {
        const value = argv[++i];
        if (!value || /[^a-z0-9-]/.test(value)) {
          throw new Error("--for-blog expects a kebab-case slug");
        }
        options.forBlogSlug = value;
        break;
      }
      case "--overwrite":
        options.overwrite = true;
        break;
      case "--remove-source":
        options.removeSource = true;
        break;
      default:
        if (arg.startsWith("--")) throw new Error(`unknown option: ${arg}`);
        paths.push(resolve(arg));
    }
  }

  if (options.forceLossless && options.lossyQuality !== null) {
    throw new Error("--lossless and --lossy are mutually exclusive");
  }
  if ((options.width === null) !== (options.height === null)) {
    throw new Error("--width and --height must be used together");
  }

  return { paths, options };
}

/**
 * Recursively collects convertible files from files and directories.
 * @param paths Input file/directory paths (absolute).
 * @returns Sources with the root they should preserve under --out.
 */
async function collectFiles(paths: string[]): Promise<CollectedFile[]> {
  const collected = new Map<string, CollectedFile>();

  for (const path of paths) {
    const info = await stat(path);
    if (info.isFile()) {
      if (SOURCE_EXTENSIONS.has(extname(path).toLowerCase())) {
        collected.set(path, { source: path, root: dirname(path) });
      }
      continue;
    }
    if (!info.isDirectory()) continue;

    const walk = async (dir: string) => {
      for (const entry of await readdir(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) {
          await walk(full);
        } else if (entry.isFile() && SOURCE_EXTENSIONS.has(extname(entry.name).toLowerCase())) {
          collected.set(full, { source: full, root: path });
        }
      }
    };
    await walk(path);
  }

  return [...collected.values()];
}

/**
 * Checks whether a path already exists.
 * @param path Path to probe.
 * @returns True when the path exists.
 */
async function exists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

/**
 * Asserts an encoded file really is WebP and, when dimensions are known,
 * that they match exactly. Guards against extension-rename mistakes.
 * Reads through a buffer on purpose: libvips caches metadata per
 * filename within a process, so a plain `sharp(path).metadata()` returns
 * stale dimensions after the same path is re-encoded in the same run.
 * @param filePath Encoded file to inspect.
 * @param expectedWidth Expected width, when known.
 * @param expectedHeight Expected height, when known.
 * @throws When the format or dimensions do not match expectations.
 */
export async function verifyImage(
  filePath: string,
  expectedWidth?: number,
  expectedHeight?: number,
): Promise<void> {
  const metadata = await sharp(await readFile(filePath)).metadata();
  if (metadata.format !== "webp") {
    throw new Error(`expected WebP but got ${metadata.format}: ${filePath}`);
  }
  if (
    expectedWidth !== undefined &&
    expectedHeight !== undefined &&
    (metadata.width !== expectedWidth || metadata.height !== expectedHeight)
  ) {
    throw new Error(
      `invalid dimensions for ${filePath}: expected ${expectedWidth}x${expectedHeight}, got ${metadata.width}x${metadata.height}`,
    );
  }
}

/**
 * Returns the existing output as a skipped result when it can be reused:
 * the file exists, overwrite is not forced, and (when target dimensions
 * are given) they match the existing file.
 * @param outputPath Candidate output file.
 * @param overwrite True when re-encoding is forced.
 * @param width Target width, when known.
 * @param height Target height, when known.
 * @returns The skipped result, or null when the file must be encoded.
 */
async function reusableOutput(
  outputPath: string,
  overwrite: boolean,
  width?: number,
  height?: number,
): Promise<ConvertToWebpResult | null> {
  if (overwrite || !(await exists(outputPath))) return null;
  // Buffer-backed read: same reason as {@link verifyImage} — a
  // filename-based read can be stale after an in-process re-encode.
  const existing = await sharp(await readFile(outputPath)).metadata();
  const dimsMatch =
    width === undefined ||
    height === undefined ||
    (existing.width === width && existing.height === height);
  if (!dimsMatch) return null;
  const info = await stat(outputPath);
  return {
    outputPath,
    bytes: info.size,
    width: existing.width ?? 0,
    height: existing.height ?? 0,
    skipped: true,
  };
}

/**
 * Builds the WebP encoder options shared by every mode: lossless at the
 * best libwebp effort, or lossy at the given quality (default q90) with
 * smart subsampling.
 * @param lossless True for pixel-exact output.
 * @param quality Lossy quality 1-100.
 * @returns Options for sharp's webp call.
 */
function webpEncoderOptions(lossless: boolean, quality?: number) {
  return lossless
    ? { lossless: true, effort: ENCODER_EFFORT }
    : { quality: quality ?? BLOG_DEFAULT_QUALITY, effort: ENCODER_EFFORT, smartSubsample: true };
}

/** A sharp pipeline instance ready to be written to disk. */
type SharpPipeline = ReturnType<typeof sharp>;

/**
 * Writes an encoded pipeline to disk and verifies the result.
 * @param pipeline Ready-to-encode sharp pipeline.
 * @param outputPath Destination file (parent dirs are created).
 * @param expectedWidth Expected width, when known.
 * @param expectedHeight Expected height, when known.
 * @returns Output path, byte size, and final dimensions.
 * @throws When encoding or verification fails.
 */
async function encodeAndVerify(
  pipeline: SharpPipeline,
  outputPath: string,
  expectedWidth?: number,
  expectedHeight?: number,
): Promise<ConvertToWebpResult> {
  await mkdir(dirname(outputPath), { recursive: true });
  const info = await pipeline.toFile(outputPath);
  await verifyImage(outputPath, expectedWidth, expectedHeight);
  return {
    outputPath,
    bytes: info.size,
    width: info.width,
    height: info.height,
    skipped: false,
  };
}

/**
 * Converts one image to WebP with optional exact-size cover-crop.
 * Decodes and re-encodes the source (never renames), bakes EXIF
 * orientation, keeps the ICC profile, strips other metadata, then
 * verifies the result.
 * @param options Conversion options.
 * @returns Output path, byte size, and final dimensions.
 * @throws When encoding or verification fails.
 */
export async function convertToWebp(options: ConvertToWebpOptions): Promise<ConvertToWebpResult> {
  const { inputPath, outputPath, width, height, animated = false } = options;
  const lossless = options.lossless ?? options.quality === undefined;
  const hasTargetDims = width !== undefined && height !== undefined;

  const reusable = await reusableOutput(outputPath, options.overwrite ?? false, width, height);
  if (reusable) return reusable;

  let pipeline = sharp(inputPath, { animated }).rotate();
  if (hasTargetDims) {
    pipeline = pipeline.resize(width, height, {
      fit: "cover",
      position: "centre",
    });
  }
  pipeline = pipeline.keepIccProfile().webp(webpEncoderOptions(lossless, options.quality));
  return encodeAndVerify(
    pipeline,
    outputPath,
    hasTargetDims ? width : undefined,
    hasTargetDims ? height : undefined,
  );
}

export interface ConvertSvgToWebpOptions {
  /** Raw SVG markup; the root element must declare pixel width/height. */
  svg: string;
  outputPath: string;
  /** Target width; requires height. Cover-crops the raster to the exact size. */
  width?: number;
  /** Target height; requires width. Cover-crops the raster to the exact size. */
  height?: number;
  /** Lossy quality 1-100. Ignored when lossless is true. */
  quality?: number;
  /** Force pixel-exact lossless output. Default: true unless quality is given. */
  lossless?: boolean;
  /** Re-encode when the output already exists. Default: false. */
  overwrite?: boolean;
}

/**
 * Rasterises SVG markup straight to WebP — the single home of the
 * SVG→WebP algorithm (the archived read cover masters in
 * `public/reads/svg-const-file.ts` encode through this). libvips renders
 * the markup at the intrinsic size declared on
 * the root element, so that element must carry exact pixel
 * width/height. sharp's `density` option is never set here: it scales
 * the whole canvas (density 150 turned a 1600×900 canvas into
 * 3333×1875). When width and height are given, the raster is
 * cover-cropped to exactly that size. Vector sources carry no EXIF
 * orientation or ICC profile, so unlike {@link convertToWebp} neither
 * step applies.
 * @param options Conversion options.
 * @returns Output path, byte size, and final dimensions.
 * @throws When encoding or verification fails.
 */
export async function convertSvgToWebp(
  options: ConvertSvgToWebpOptions,
): Promise<ConvertToWebpResult> {
  const { svg, outputPath, width, height } = options;
  const lossless = options.lossless ?? options.quality === undefined;
  const hasTargetDims = width !== undefined && height !== undefined;

  const reusable = await reusableOutput(outputPath, options.overwrite ?? false, width, height);
  if (reusable) return reusable;

  let pipeline = sharp(Buffer.from(svg));
  if (hasTargetDims) {
    pipeline = pipeline.resize(width, height, {
      fit: "cover",
      position: "centre",
    });
  }
  pipeline = pipeline.webp(webpEncoderOptions(lossless, options.quality));
  return encodeAndVerify(
    pipeline,
    outputPath,
    hasTargetDims ? width : undefined,
    hasTargetDims ? height : undefined,
  );
}

/**
 * Generates the four mandatory blog assets from one source image,
 * following `.opencode/commands/blogs-image-generation.md`:
 * `<slug>-cover.webp`, `<slug>-thumbnail.webp`, `<slug>-og.webp`,
 * `<slug>-twitter.webp`. Inline visuals use {@link convertToWebp}
 * directly with `BLOG_IMAGE_SIZES.inline`.
 * @param options Input path, slug, optional output dir (default
 * `public/blogs/<slug>`), quality (default 90), or lossless force.
 * @returns Per-asset byte sizes.
 */
export async function generateBlogImages(options: {
  inputPath: string;
  slug: string;
  outputDir?: string;
  quality?: number;
  lossless?: boolean;
  overwrite?: boolean;
}): Promise<BlogAssetResult[]> {
  const outputDir = options.outputDir ?? join(APP_ROOT, "public", "blogs", options.slug);
  const assets = [
    { asset: "cover", ...BLOG_IMAGE_SIZES.cover },
    { asset: "thumbnail", ...BLOG_IMAGE_SIZES.thumbnail },
    { asset: "og", ...BLOG_IMAGE_SIZES.og },
    { asset: "twitter", ...BLOG_IMAGE_SIZES.twitter },
  ] as const;

  const results: BlogAssetResult[] = [];
  for (const { asset, width, height } of assets) {
    const filename = `${options.slug}-${asset}${OUTPUT_EXTENSION}`;
    const result = await convertToWebp({
      inputPath: options.inputPath,
      outputPath: join(outputDir, filename),
      width,
      height,
      quality: options.quality,
      lossless: options.lossless,
      overwrite: options.overwrite,
    });
    results.push({ asset, filename, bytes: result.bytes });
    console.log(`✓ ${filename} (${width}x${height}, ${formatBytes(result.bytes)})`);
  }
  return results;
}

/**
 * Encodes one source image to WebP and reports the size delta.
 * @param file Collected source file.
 * @param options Parsed CLI options.
 * @returns Per-file result with byte counts.
 */
async function convertOne(file: CollectedFile, options: CliOptions): Promise<FileResult> {
  const withoutExt = file.source.slice(0, -extname(file.source).length);
  const output = options.outDir
    ? join(options.outDir, `${relative(file.root, withoutExt)}${OUTPUT_EXTENSION}`)
    : `${withoutExt}${OUTPUT_EXTENSION}`;
  const sourceStats = await stat(file.source);
  const base: FileResult = {
    source: file.source,
    output,
    status: "converted",
    sourceBytes: sourceStats.size,
    outputBytes: 0,
  };

  try {
    const metadata = await sharp(file.source).metadata();
    const result = await convertToWebp({
      inputPath: file.source,
      outputPath: output,
      width: options.width ?? undefined,
      height: options.height ?? undefined,
      quality: options.lossyQuality ?? undefined,
      animated: (metadata.pages ?? 1) > 1,
      overwrite: options.overwrite,
    });

    if (result.skipped) return { ...base, status: "skipped", outputBytes: result.bytes };
    if (options.removeSource) await unlink(file.source);
    return { ...base, outputBytes: result.bytes };
  } catch (error) {
    return {
      ...base,
      status: "failed",
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * Runs async tasks with bounded concurrency.
 * @param items Items to process.
 * @param limit Max concurrent tasks.
 * @param worker Per-item task.
 * @returns Results in input order.
 */
async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await worker(items[index]);
    }
  });
  await Promise.all(runners);
  return results;
}

/**
 * Formats a byte count for display.
 * @param bytes Byte count.
 * @returns Human-readable size string.
 */
function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Formats a path for display: relative to cwd when inside it, absolute otherwise.
 * @param path Absolute path.
 * @returns Display path.
 */
function displayPath(path: string): string {
  const rel = relative(process.cwd(), path);
  return rel.startsWith("..") ? path : rel;
}

/**
 * Renders one result line for the report.
 * @param result Per-file result.
 */
function printResult(result: FileResult): void {
  const name = displayPath(result.source);
  if (result.status === "skipped") {
    console.log(`↷ skipped   ${name} (output exists)`);
    return;
  }
  if (result.status === "failed") {
    console.log(`✗ failed    ${name}: ${result.error}`);
    return;
  }
  const delta =
    result.sourceBytes === 0
      ? ""
      : ` (${formatBytes(result.sourceBytes)} → ${formatBytes(result.outputBytes)}, ${(((result.outputBytes - result.sourceBytes) / result.sourceBytes) * 100).toFixed(1)}%)`;
  console.log(`✓ converted ${name}${delta}`);
}

/**
 * Prints the summary block and returns the process exit code.
 * @param results All per-file results.
 * @returns 0 when nothing failed, 1 otherwise.
 */
function printSummary(results: FileResult[]): number {
  const converted = results.filter((r) => r.status === "converted");
  const skipped = results.filter((r) => r.status === "skipped");
  const failed = results.filter((r) => r.status === "failed");
  const sourceBytes = converted.reduce((sum, r) => sum + r.sourceBytes, 0);
  const outputBytes = converted.reduce((sum, r) => sum + r.outputBytes, 0);

  console.log(
    `\n${converted.length} converted, ${skipped.length} skipped, ${failed.length} failed`,
  );
  if (converted.length > 0) {
    const saved = sourceBytes - outputBytes;
    const percent = sourceBytes === 0 ? 0 : (saved / sourceBytes) * 100;
    console.log(
      `total: ${formatBytes(sourceBytes)} → ${formatBytes(outputBytes)} (${saved >= 0 ? "saved" : "grew"} ${formatBytes(Math.abs(saved))}, ${percent.toFixed(1)}%)`,
    );
  }
  return failed.length > 0 ? 1 : 0;
}

const USAGE =
  "usage: bun run scripts/webp-convertor.ts <path> [morePaths...] [--for-blog <slug>] [--width <n> --height <n>] [--lossy <1-100>] [--lossless] [--out <dir>] [--overwrite] [--remove-source]";

/** CLI entry point — guarded so other scripts (reads-image-variants) can import the helpers above. */
if (import.meta.main) {
  try {
    const { paths, options } = parseArgs(process.argv.slice(2));

    if (options.forBlogSlug) {
      if (options.width !== null || options.height !== null) {
        throw new Error("--width/--height cannot be combined with --for-blog");
      }
      if (paths.length !== 1) {
        throw new Error("--for-blog requires exactly one input image");
      }
      const inputStat = await stat(paths[0]);
      if (!inputStat.isFile()) {
        throw new Error("--for-blog input must be a single image file");
      }
      const outputDir = options.outDir ?? join(APP_ROOT, "public", "blogs", options.forBlogSlug);
      const quality = options.forceLossless
        ? undefined
        : (options.lossyQuality ?? BLOG_DEFAULT_QUALITY);
      console.log(
        `generating blog assets for "${options.forBlogSlug}" from ${displayPath(paths[0])} [${options.forceLossless ? "lossless" : `lossy q${quality}`}, effort ${ENCODER_EFFORT}]`,
      );
      await generateBlogImages({
        inputPath: paths[0],
        slug: options.forBlogSlug,
        outputDir,
        quality,
        overwrite: options.overwrite,
      });
      process.exit(0);
    }

    if (paths.length === 0) {
      console.error(USAGE);
      process.exit(1);
    }

    const files = await collectFiles(paths);
    if (files.length === 0) {
      console.error("no convertible images found (raster images or .svg)");
      process.exit(1);
    }

    const mode =
      options.forceLossless || options.lossyQuality === null
        ? "lossless"
        : `lossy q${options.lossyQuality}`;
    const dims =
      options.width !== null && options.height !== null
        ? `, cover-crop ${options.width}x${options.height}`
        : "";
    console.log(
      `converting ${files.length} image(s) → webp [${mode}, effort ${ENCODER_EFFORT}${dims}]\n`,
    );

    const results = await mapWithConcurrency(files, CONCURRENCY, (file) =>
      convertOne(file, options),
    );
    for (const result of results) printResult(result);
    process.exit(printSummary(results));
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    console.error(USAGE);
    process.exit(1);
  }
}
