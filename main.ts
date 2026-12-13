// main.ts — hand-in program for Saltroad Tactics II (Node 22, stdlib only).
// Copies game/ and screenshots/ beside this file into the output directory
// (MAKEFUN_OUTPUT_DIR outside the grader, /output inside it) and writes
// dossier.json with the vendored make.fun library, using the scorer's caps.
// Deterministic: the same repository always produces byte-identical output.

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { closeSync, lstatSync, openSync, readdirSync, readSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, DossierError } from "./vendor/makefun-game.ts";
import {
  DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES, type DossierCaps,
} from "./vendor/makefun-game.ts";

const here = fileURLToPath(new URL(".", import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// The scorer's caps: only text_max_bytes shapes the dossier bytes; the rest
// refuse an entry the scorer would refuse anyway.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, "game"), join(out, "game"), { recursive: true });
mkdirSync(join(out, "screenshots"), { recursive: true });
if (existsSync(join(here, "screenshots"))) {
  cpSync(join(here, "screenshots"), join(out, "screenshots"), { recursive: true });
}

try {
  writeFileSync(join(out, "dossier.json"), buildDossier(out, caps));
  console.log("Saltroad Tactics II: game/, screenshots/ and dossier.json written to " + out);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; report every problem found so
  // a local run shows all fixes at once, then exit nonzero.
  console.error(refusalReport(out, caps, err));
  process.exitCode = 1;
}

// ---- refusal reporting: list every cap/rule the entry breaks ----

function refusalReport(dir: string, caps: DossierCaps, err: Error): string {
  const problems = collectRefusals(dir, caps);
  if (problems.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${problems.length} reason${problems.length === 1 ? "" : "s"}):`,
    ...problems.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join("\n");
}

function collectRefusals(dir: string, caps: DossierCaps): string[] {
  const found: string[] = [];
  const num = (v: number): string => v.toLocaleString("en-US");
  const isDir = (path: string): boolean => {
    try { return lstatSync(path).isDirectory(); } catch { return false; }
  };
  const listing = (path: string, shown: string) => {
    try { return readdirSync(path, { withFileTypes: true }); }
    catch { found.push(`dossier: ${shown} cannot be read`); return []; }
  };

  const gameDir = join(dir, "game");
  const maxEntries = caps.game_max_files ?? Infinity;
  const maxBytes = caps.game_max_bytes ?? Infinity;
  const maxPath = caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;
  if (!isDir(gameDir)) {
    found.push("dossier: game/ is missing or not a directory");
  } else {
    const files: { path: string; bytes: number }[] = [];
    let entries = 0;
    const stack = [""];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      for (const entry of listing(rel === "" ? gameDir : join(gameDir, rel), rel === "" ? "game/" : `game/${rel}/`)) {
        const path = rel === "" ? entry.name : `${rel}/${entry.name}`;
        if (Buffer.byteLength(path) > maxPath) {
          found.push(`dossier cap: game/${path} is a path of ${num(Buffer.byteLength(path))} bytes (max ${num(maxPath)})`);
        }
        entries++;
        const st = lstatSync(join(gameDir, path));
        if (st.isDirectory()) stack.push(path);
        else if (st.isFile()) files.push({ path, bytes: st.size });
        else found.push(`dossier: game/${path} is a symbolic link or special file`);
      }
    }
    if (entries > maxEntries) {
      found.push(`dossier cap: game/ has ${num(entries)} files and directories (max ${num(maxEntries)})`);
    }
    const total = files.reduce((sum, f) => sum + f.bytes, 0);
    if (total > maxBytes) {
      const largest = [...files].sort((a, b) => b.bytes - a.bytes).slice(0, 3)
        .map((f) => `game/${f.path} (${num(f.bytes)} bytes)`);
      found.push(`dossier cap: game/ files come to ${num(total)} bytes (max ${num(maxBytes)}); largest: ${largest.join(", ")}`);
    }
    const index = files.find((f) => f.path === "index.html");
    if (index === undefined) found.push("dossier: game/index.html is missing");
    else if (index.bytes > INDEX_HTML_MAX_BYTES) {
      found.push(`dossier cap: game/index.html is ${num(index.bytes)} bytes (max ${num(INDEX_HTML_MAX_BYTES)})`);
    }
  }

  const shotsDir = join(dir, "screenshots");
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDir(shotsDir)) {
    found.push("dossier: screenshots/ is missing or not a directory");
  } else {
    const shots = listing(shotsDir, "screenshots/")
      .filter((e) => e.isFile() && !e.name.startsWith("."))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push("dossier: screenshots/ holds no image");
    if (shots.length > maxShots) {
      found.push(`dossier cap: screenshots/ has ${num(shots.length)} files (max ${num(maxShots)}): ${shots.join(", ")}`);
    }
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        found.push(`dossier: screenshots/${name}: name must be letters, digits and . _ -`);
      }
      const bytes = lstatSync(path).size;
      if (bytes > maxShotBytes) {
        found.push(`dossier cap: screenshots/${name} is ${num(bytes)} bytes (max ${num(maxShotBytes)})`);
      }
      const head = Buffer.alloc(8);
      const fd = openSync(path, "r");
      try { readSync(fd, head, 0, 8, 0); } finally { closeSync(fd); }
      if (!head.equals(pngMagic) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
      }
    }
  }
  return found;
}
