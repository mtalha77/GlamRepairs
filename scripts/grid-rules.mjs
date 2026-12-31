/**
 * HANDOVER-89 §1 — what counts as off the 8 point grid, shared by the guard
 * (scripts/check-grid.mjs) so review and CI agree.
 *
 * In scope: padding, margin, gap, space-between, height (and min/max/size)
 * and radius. Out of scope: widths and positions (the handover lists
 * margin, padding, gap, height and radius), and text sizes (the type scale
 * is reviewed by eye).
 *
 * Allowed: Tailwind's even steps (multiples of 8px), `px`, `0`, step 1 (4px,
 * inside a component for icon gaps and borders), and heights/sizes of 20px
 * and under (icons and dots). Off grid: odd and half steps, and arbitrary
 * values like mt-[13px].
 */
export const SPACING_PREFIX = "-?(?:p|px|py|pt|pr|pb|pl|ps|pe|m|mx|my|mt|mr|mb|ml|ms|me|gap|gap-x|gap-y|space-x|space-y|scroll-mt|scroll-pt)";
export const HEIGHT_PREFIX = "(?:h|min-h|max-h|size)";
export const RADIUS = /(?<![\w-])rounded(?:-[trblse]{1,2})?-(?:sm|md|xl|\[[^\]%]+\])(?![\w-])/g;

const STEP = String.raw`(\d+(?:\.\d+)?)`;
export const SPACING_STEP = new RegExp(String.raw`(?<![\w-])(?:[a-z0-9-]+:)*(${SPACING_PREFIX})-${STEP}(?![\w.\-/])`, "g");
export const HEIGHT_STEP = new RegExp(String.raw`(?<![\w-])(?:[a-z0-9-]+:)*(${HEIGHT_PREFIX})-${STEP}(?![\w.\-/])`, "g");
export const ARBITRARY = new RegExp(String.raw`(?<![\w-])(?:[a-z0-9-]+:)*(${SPACING_PREFIX}|${HEIGHT_PREFIX})-\[(-?\d*\.?\d+)(px|rem)\]`, "g");

export function stepOffGrid(prefix, step) {
  const n = Number(step);
  if (n === 0 || n === 1) return false;
  if (/^(?:h|min-h|max-h|size)$/.test(prefix) && n <= 5) return false;
  return !(Number.isInteger(n) && n % 2 === 0);
}

/** Every off-grid token in a source string. */
export function offGridTokens(src) {
  const out = [];
  for (const m of src.matchAll(SPACING_STEP)) if (stepOffGrid(m[1].replace(/^-/, ""), m[2])) out.push(m[0]);
  for (const m of src.matchAll(HEIGHT_STEP)) if (stepOffGrid(m[1], m[2])) out.push(m[0]);
  for (const m of src.matchAll(ARBITRARY)) {
    const px = m[3] === "rem" ? Number(m[2]) * 16 : Number(m[2]);
    if (/^(?:h|min-h|max-h|size)$/.test(m[1]) && Math.abs(px) <= 20) continue;
    out.push(m[0]);
  }
  for (const m of src.matchAll(RADIUS)) out.push(m[0]);
  return out;
}

export function hexTokens(src) {
  return [...src.matchAll(/(?<![\w&])#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?(?:[0-9a-fA-F]{2})?\b/g)].map((m) => m[0]);
}
