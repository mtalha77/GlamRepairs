import type { HTMLAttributes, ReactNode, Ref } from "react";

/**
 * HANDOVER-89 — the one card shell on the public site.
 *
 *   level 1  surface   large background panels, spec strips
 *   level 2  card      content cards, FAQ items, form steps
 *   level 3  floating  nav, sticky Get Started, modals, price card
 *
 * Rules (docs/design-system.md): a level 2 card may sit on a level 1 panel;
 * nothing sits on level 3; never glass behind long reading text. Under 860px
 * levels 1 and 2 drop their blur, and level 3 keeps it only with `keepBlur`
 * (the nav), so a phone has at most one blurred element on screen.
 */
type Level = 1 | 2 | 3;
type Radius = 1 | 2 | 3 | "full";
type Tag = "div" | "section" | "article" | "aside" | "header" | "nav" | "li" | "form" | "figure";

const RADIUS: Record<Radius, string> = {
  1: "rounded-2xl",
  2: "rounded-3xl",
  3: "rounded-4xl",
  full: "rounded-full",
};

/* Large panels get the large radius, cards and floating chrome the middle. */
const DEFAULT_RADIUS: Record<Level, Radius> = { 1: 3, 2: 2, 3: 2 };

type GlassProps = HTMLAttributes<HTMLElement> & {
  level?: Level;
  as?: Tag;
  radius?: Radius;
  /** Level 3 only: keep the blur on phones. The nav, and nothing else. */
  keepBlur?: boolean;
  /**
   * Levels 2 and 3: the same look without backdrop-filter. For rows of three
   * or more cards (at most three blurred elements in a viewport, nav
   * included), for small floating chrome over changing content, and for
   * anything that animates or repeats in a long list.
   */
  flat?: boolean;
  children?: ReactNode;
  ref?: Ref<HTMLElement>;
};

export default function Glass({
  level = 2,
  as: Element = "div",
  radius,
  keepBlur = false,
  flat = false,
  className = "",
  children,
  ...rest
}: GlassProps) {
  const classes = [
    flat && level === 2 ? "glass-flat" : flat && level === 3 ? "glass-flat-3" : `glass-${level}`,
    RADIUS[radius ?? DEFAULT_RADIUS[level]],
    keepBlur && level === 3 ? "glass-keep-blur" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");
  return (
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- one polymorphic tag
    <Element className={classes} {...(rest as any)}>
      {children}
    </Element>
  );
}
