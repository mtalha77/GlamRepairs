/** True when the visitor asked for reduced motion. Safe on the server. */
export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
