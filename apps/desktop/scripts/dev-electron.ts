import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { DEV_NAME } from "#/dev-name.ts";

const ICON = fileURLToPath(new URL("../build/icon-dev.png", import.meta.url));

// WARNING: `sips` fails to write a 1024 px icns.
const ICON_SIZE = "512";

const OUTPUT = fileURLToPath(
  new URL("../node_modules/.courriel-dev", import.meta.url)
);

const PLIST = {
  CFBundleDisplayName: DEV_NAME,
  CFBundleIdentifier: "com.ntatoud.courriel.dev",
  CFBundleName: DEV_NAME,
};

const run = (command: string, args: readonly string[]) => {
  execFileSync(command, args, { stdio: ["ignore", "ignore", "inherit"] });
};

/**
 * The Electron binary `dev` runs. macOS takes the name and the icon in the
 * Dock from the bundle, whatever the app sets, so there it is a renamed copy.
 */
export const devElectron = () => {
  const electron = String(createRequire(import.meta.url)("electron"));

  if (process.platform !== "darwin") {
    return electron;
  }

  const bundle = path.join(OUTPUT, `${DEV_NAME}.app`);
  const contents = path.join(bundle, "Contents");
  const icns = path.join(contents, "Resources/electron.icns");

  rmSync(OUTPUT, { force: true, recursive: true });
  mkdirSync(OUTPUT, { recursive: true });
  run("cp", ["-cR", path.resolve(electron, "../../.."), bundle]);
  run("/usr/libexec/PlistBuddy", [
    ...Object.entries(PLIST).flatMap(([key, value]) => [
      "-c",
      `Set :${key} ${value}`,
    ]),
    path.join(contents, "Info.plist"),
  ]);
  run("sips", [
    "-z",
    ICON_SIZE,
    ICON_SIZE,
    "-s",
    "format",
    "icns",
    ICON,
    "--out",
    icns,
  ]);

  return path.join(contents, "MacOS/Electron");
};
