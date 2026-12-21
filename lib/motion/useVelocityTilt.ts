"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { clamp, prefersReducedMotion } from "@/lib/motion/reducedMotion";

const CAP_DEG = 5;
/** Degrees per px/ms of pointer speed. A brisk 1px/ms throw tilts 4deg. */
const GAIN = 4;
/** With no movement for this long the tilt settles back to zero. */
const SETTLE_MS = 90;

/**
 * Handover 86 item 7, velocity tilt. Feed it pointer x positions while
 * dragging; it returns a tilt in degrees from the pointer's speed, smoothed,
 * capped at 5 degrees, and 0 under reduced motion (the cap becomes 0).
 */
export function useVelocityTilt() {
  const [tilt, setTilt] = useState(0);
  const last = useRef<{ x: number; t: number } | null>(null);
  const settle = useRef<number | undefined>(undefined);

  const track = useCallback((x: number) => {
    const now = performance.now();
    const prev = last.current;
    last.current = { x, t: now };
    if (!prev) return;
    const cap = prefersReducedMotion() ? 0 : CAP_DEG;
    const speed = (x - prev.x) / Math.max(now - prev.t, 8);
    setTilt((t) => clamp(t * 0.5 + speed * GAIN * 0.5, -cap, cap));
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(() => setTilt(0), SETTLE_MS);
  }, []);

  const reset = useCallback(() => {
    last.current = null;
    window.clearTimeout(settle.current);
    setTilt(0);
  }, []);

  useEffect(() => () => window.clearTimeout(settle.current), []);

  return { tilt, track, reset };
}
