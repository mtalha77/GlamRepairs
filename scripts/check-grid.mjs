#!/usr/bin/env node
/**
 * HANDOVER-89 guard: no file on the public site may gain spacing off the
 * 8 point grid, or hex colours, compared with scripts/grid-baseline.json.
 * The baseline only ratchets down: run with --update after fixing a file.
 *
 *   node scripts/check-grid.mjs            check (CI)
 *   node scripts/check-grid.mjs --update   rewrite the baseline
 *   node scripts/check-grid.mjs --report   counts per file, worst first
 */
import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { hexTokens, offGridTokens } from "./grid-rules.mjs";

const ROOT = new URL("..", import.meta.url).pathname;
const BASELINE = join(ROOT, "scripts/grid-baseline.json");
// Studio is out of scope (HANDOVER-89 §6.7); so are internal test pages and
// API routes. Illustrations draw with literal colours by design, and the
// generated share images (opengraph-image, icon) render outside the page,
// where CSS variables do not exist.
const SKIP = /(^|\/)(studio|testPortal|api|test)(\/|$)|components\/illustration\/|opengraph-image|twitter-image|\/icon\.tsx$/;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (p.endsWith(".tsx")) out.push(relative(ROOT, p));
  }
  return out;
}

const files = [...walk(join(ROOT, "app")), ...walk(join(ROOT, "components"))].filter((f) => !SKIP.test(f)).sort();
const now = {};
for (const f of files) {
  const src = readFileSync(join(ROOT, f), "utf8");
  const grid = offGridTokens(src).length;
  const hex = hexTokens(src).length;
  if (grid || hex) now[f] = { grid, hex };
}

const mode = process.argv[2];
if (mode === "--update") {
  writeFileSync(BASELINE, JSON.stringify(now, null, 2) + "\n");
  const t = Object.values(now).reduce((a, v) => ({ grid: a.grid + v.grid, hex: a.hex + v.hex }), { grid: 0, hex: 0 });
  console.log(`Baseline written: ${Object.keys(now).length} files, ${t.grid} off-grid, ${t.hex} hex.`);
  process.exit(0);
}
if (mode === "--report") {
  for (const [f, v] of Object.entries(now).sort((a, b) => b[1].grid + b[1].hex - (a[1].grid + a[1].hex))) console.log(`${String(v.grid).padStart(4)} grid ${String(v.hex).padStart(4)} hex  ${f}`);
  process.exit(0);
}

let base = {};
try { base = JSON.parse(readFileSync(BASELINE, "utf8")); } catch { /* no baseline: everything must be clean */ }
const failures = [];
for (const [f, v] of Object.entries(now)) {
  const b = base[f] ?? { grid: 0, hex: 0 };
  if (v.grid > b.grid) failures.push(`${f}: ${v.grid} off-grid spacing values (baseline ${b.grid}). Use an even Tailwind step (2, 4, 6, 8, 10, 12, 16, 20, 24, 32).`);
  if (v.hex > b.hex) failures.push(`${f}: ${v.hex} hex colours (baseline ${b.hex}). Use a brand token.`);
}
if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log(`Grid check passed: ${files.length} files.`);
