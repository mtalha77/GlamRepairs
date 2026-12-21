"use client";

import { useEffect, useId, useRef, useState, type MouseEvent, type PointerEvent } from "react";

import { useFormStatus } from "react-dom";

import { prefersReducedMotion } from "@/lib/motion/reducedMotion";

const HOLD_MS = 800;

/**
 * Handover 86 item 5, hold to confirm, for the actions that cannot be
 * undone.
 *
 * Pointer: press and hold for 800ms. A rAF loop writes --p (0 to 1) and the
 * fill is scaleX(var(--p)); letting go early drains it and nothing happens.
 *
 * Keyboard, switch access and screen readers: Space or Enter gives the
 * standard confirm dialog instead (a keyboard click arrives with detail 0),
 * so no one is asked to hold a key. Under reduced motion the pointer gets
 * the same dialog, since the fill would not be seen filling.
 *
 * Progress is announced politely: when the hold starts, at halfway and when
 * it completes or is let go.
 */
export default function HoldToConfirm({
  onConfirm,
  confirmMessage,
  label,
  pendingLabel,
  pending = false,
  disabled = false,
  className,
}: {
  onConfirm: () => void;
  confirmMessage: string;
  label: string;
  pendingLabel?: string;
  pending?: boolean;
  disabled?: boolean;
  className: string;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const frame = useRef<number | undefined>(undefined);
  const startedAt = useRef<number | null>(null);
  const halfway = useRef(false);
  const [holding, setHolding] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const hintId = useId();

  useEffect(() => () => cancelAnimationFrame(frame.current ?? 0), []);
  // Drain the fill once the action has finished and the button is still here.
  useEffect(() => {
    if (!pending) ref.current?.style.setProperty("--p", "0");
  }, [pending]);

  const setP = (p: number) => ref.current?.style.setProperty("--p", p.toFixed(3));

  const stop = (completed: boolean) => {
    cancelAnimationFrame(frame.current ?? 0);
    startedAt.current = null;
    setHolding(false);
    setP(completed ? 1 : 0);
    if (!completed) setAnnouncement("Let go. Nothing was changed.");
  };

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (disabled || pending || e.button !== 0 || prefersReducedMotion()) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const started = performance.now();
    startedAt.current = started;
    halfway.current = false;
    setHolding(true);
    setAnnouncement(`Hold to confirm: ${label}.`);
    const loop = (now: number) => {
      if (startedAt.current !== started) return;
      const p = Math.min(Math.max(now - started, 0) / HOLD_MS, 1);
      setP(p);
      if (p >= 0.5 && !halfway.current) {
        halfway.current = true;
        setAnnouncement("Halfway, keep holding.");
      }
      if (p >= 1) {
        stop(true);
        setAnnouncement("Confirmed.");
        onConfirm();
        return;
      }
      frame.current = requestAnimationFrame(loop);
    };
    frame.current = requestAnimationFrame(loop);
  };

  const onPointerEnd = () => {
    if (startedAt.current !== null) stop(false);
  };

  const onClick = (e: MouseEvent<HTMLButtonElement>) => {
    // A pointer click is the end of a hold, already handled. A keyboard or
    // assistive-tech click (detail 0), or any click under reduced motion,
    // gets the ordinary confirmation.
    if (e.detail !== 0 && !prefersReducedMotion()) return;
    if (disabled || pending) return;
    if (window.confirm(confirmMessage)) onConfirm();
  };

  const face = pending ? "pending" : holding ? "holding" : "idle";
  const faces: [string, string][] = [
    ["idle", `Hold to ${label.charAt(0).toLowerCase()}${label.slice(1)}`],
    ["holding", "Keep holding…"],
    ["pending", pendingLabel ?? "Working…"],
  ];

  return (
    <>
      <button
        ref={ref}
        type="button"
        disabled={disabled || pending}
        data-holding={holding ? "" : undefined}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onPointerLeave={onPointerEnd}
        onContextMenu={(e) => e.preventDefault()}
        onClick={onClick}
        aria-describedby={hintId}
        className={`gr-hold ${className}`}
      >
        <span aria-hidden className="gr-hold__fill" />
        {/* One grid cell for every label, so the width never changes. */}
        <span className="grid justify-items-center">
          {faces.map(([key, text]) => (
            <span
              key={key}
              aria-hidden={face !== key}
              className={`col-start-1 row-start-1 transition-opacity duration-150 ease-out ${face === key ? "opacity-100" : "opacity-0"}`}
            >
              {text}
            </span>
          ))}
        </span>
      </button>
      <span id={hintId} className="sr-only">
        Press and hold, or press Enter to confirm in a dialog.
      </span>
      <span className="sr-only" aria-live="polite">
        {announcement}
      </span>
    </>
  );
}

/**
 * HoldToConfirm as a form's submit: on confirm it submits the form it sits
 * in, and shows the form's pending state. For server-action forms.
 */
export function HoldSubmit(props: Omit<Parameters<typeof HoldToConfirm>[0], "onConfirm" | "pending">) {
  const { pending } = useFormStatus();
  const anchor = useRef<HTMLSpanElement>(null);
  return (
    <span ref={anchor} className="contents">
      <HoldToConfirm {...props} pending={pending} onConfirm={() => anchor.current?.closest("form")?.requestSubmit()} />
    </span>
  );
}
