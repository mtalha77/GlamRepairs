"use client";

import { useEffect, useRef } from "react";

import { clamp, prefersReducedMotion } from "@/lib/motion/reducedMotion";

const MAX_PX = 6;

/**
 * Handover 86 item 8, the magnetic button. The element leans towards the
 * pointer by at most 6px, only on a device with a real hover and a fine
 * pointer, never under reduced motion. It writes --mx and --my; the
 * `gr-magnet` class turns them into a transform, and the element's own
 * transition smooths it. One per page.
 */
export function useMagnetic<T extends HTMLElement>(enabled = true) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches || prefersReducedMotion()) return;

    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) * 0.18;
      const dy = (e.clientY - (r.top + r.height / 2)) * 0.18;
      el.style.setProperty("--mx", `${clamp(dx, -MAX_PX, MAX_PX).toFixed(2)}px`);
      el.style.setProperty("--my", `${clamp(dy, -MAX_PX, MAX_PX).toFixed(2)}px`);
    };
    const leave = () => {
      el.style.setProperty("--mx", "0px");
      el.style.setProperty("--my", "0px");
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
      leave();
    };
  }, [enabled]);

  return ref;
}
