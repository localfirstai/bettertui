import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { delimiter, dirname, join, resolve } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

/**
 * Cross-platform wrapper for building the local napi-rs `bettertui_engine.node`
 * addon. Respects `BETTERTUI_SKIP_NATIVE_BUILD=1` when a prebuilt addon has
 * already been placed into `dist/` (for example by an upstream CI job).
 */
function main(): void {
  const packageRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));
  const distDir = join(packageRoot, "dist");
  const addonPath = join(distDir, "bettertui_engine.node");
  const engineDtsPath = join(packageRoot, "crates", "engine", "index.d.ts");
  const distDtsPath = join(distDir, "index.d.ts");

  if (process.env.BETTERTUI_SKIP_NATIVE_BUILD === "1" && existsSync(addonPath)) {
    if (existsSync(engineDtsPath) && !existsSync(distDtsPath)) {
      copyFileSync(engineDtsPath, distDtsPath);
    }
    console.log("Skipping native build (BETTERTUI_SKIP_NATIVE_BUILD=1 and addon present).");
    return;
  }

  const isRelease = process.argv.includes("--release");
  const cargoBin = join(homedir(), ".cargo", "bin");
  const currentPath = process.env.PATH ?? "";
  const env = {
    ...process.env,
    PATH: currentPath.includes(cargoBin) ? currentPath : `${cargoBin}${delimiter}${currentPath}`,
  };

  const require = createRequire(import.meta.url);
  const napiPkgDir = dirname(require.resolve("@napi-rs/cli/package.json"));
  const napiCli = join(napiPkgDir, "dist", "cli.js");
  const args = [
    napiCli,
    "build",
    "--manifest-path",
    "crates/engine/Cargo.toml",
    "--features",
    "napi",
    ...(isRelease ? ["--release"] : []),
    "--output-dir",
    "./dist",
    "--dts",
    "../crates/engine/index.d.ts",
  ];

  const result = spawnSync(process.execPath, args, {
    cwd: packageRoot,
    env,
    stdio: "inherit",
  });

  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }

  if (existsSync(engineDtsPath)) {
    copyFileSync(engineDtsPath, distDtsPath);
  }
}

main();
