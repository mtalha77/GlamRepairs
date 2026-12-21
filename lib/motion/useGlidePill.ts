"use client";

import { useLayoutEffect, useRef } from "react";

import { prefersReducedMotion } from "@/lib/motion/reducedMotion";

type Box = { x: number; y: number; w: number; h: number };

/**
 * Handover 86 item 2, the tab pill glide.
 *
 * One pill per group, under the buttons. It is sized once to the active
 * button and then moved with transform only (FLIP): it starts at the old
 * button's place, scaled to the old width, and runs to scaleX(1) at the new
 * one. A ResizeObserver re-places it without animating when the group
 * reflows, so a wrapped row or a font swap never leaves it behind.
 *
 * The active button is whichever has aria-pressed or aria-selected "true".
 * The container gets data-pill="ready" once the pill is placed, so active
 * buttons can drop their own background only when the pill is there to
 * replace it (no-JS and the first paint keep the plain active style).
 */
export function useGlidePill<C extends HTMLElement>(activeKey: string) {
  const containerRef = useRef<C>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const last = useRef<Box | null>(null);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const pill = pillRef.current;
    if (!container || !pill) return;

    const place = (animate: boolean) => {
      const active = container.querySelector<HTMLElement>('[aria-pressed="true"],[aria-selected="true"]');
      if (!active) {
        pill.style.opacity = "0";
        last.current = null;
        delete container.dataset.pill;
        return;
      }
      const next: Box = { x: active.offsetLeft, y: active.offsetTop, w: active.offsetWidth, h: active.offsetHeight };
      const from = last.current;
      last.current = next;
      pill.style.width = `${next.w}px`;
      pill.style.height = `${next.h}px`;
      pill.style.transform = `translate(${next.x}px, ${next.y}px)`;
      pill.style.opacity = "1";
      container.dataset.pill = "ready";
      if (!animate || !from || prefersReducedMotion() || next.w === 0) return;
      if (from.x === next.x && from.y === next.y && from.w === next.w) return;
      pill.animate(
        [
          { transform: `translate(${from.x}px, ${from.y}px) scaleX(${from.w / next.w})` },
          { transform: `translate(${next.x}px, ${next.y}px) scaleX(1)` },
        ],
        { duration: 280, easing: "cubic-bezier(.2,.8,.2,1)" },
      );
    };

    place(true);
    const observer = new ResizeObserver(() => place(false));
    observer.observe(container);
    return () => observer.disconnect();
  }, [activeKey]);

  return { containerRef, pillRef };
}
