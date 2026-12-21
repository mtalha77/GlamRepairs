import type { ReactNode } from "react";

export type ProgressState = "idle" | "progress" | "done";

/**
 * Handover 86 item 3, button to progress. Goes inside an existing button,
 * which keeps its own classes and adds `relative isolate overflow-hidden`.
 *
 * The three labels share one grid cell, so the button is always as wide as
 * the longest of them and never changes width between states. Only the
 * current label is exposed to assistive tech, so the button's name is the
 * state. The fill behind the text creeps while waiting and completes on
 * done. The caller disables the button on entering progress.
 */
export default function ProgressFace({
  state,
  idle,
  progress,
  done,
}: {
  state: ProgressState;
  idle: ReactNode;
  progress: ReactNode;
  done: ReactNode;
}) {
  const faces: [ProgressState, ReactNode][] = [
    ["idle", idle],
    ["progress", progress],
    ["done", done],
  ];
  return (
    <>
      <span aria-hidden className="gr-progress-fill" data-state={state} />
      <span className="grid justify-items-center">
        {faces.map(([key, label]) => (
          <span
            key={key}
            aria-hidden={state !== key}
            className={`col-start-1 row-start-1 transition-opacity duration-200 ease-out ${state === key ? "opacity-100" : "opacity-0"}`}
          >
            {label}
          </span>
        ))}
      </span>
    </>
  );
}
