import type { ReactNode } from "react";

/**
 * HANDOVER-89 §2 — the one section header: eyebrow, H2 on the heading
 * scale, one lead paragraph. Wrap the single emphasised phrase of the title
 * in <Em>; italic serif purple is reserved for that phrase and card titles.
 *
 * Spacing shows grouping: 8px eyebrow to heading, 16px heading to lead,
 * and the section's own content starts 48px below (mt-12 on the next block).
 */
type SectionHeadingProps = {
  eyebrow?: ReactNode;
  title: ReactNode;
  lead?: ReactNode;
  align?: "left" | "center";
  /** h2 by default. The page H1 uses type-display and is not this. */
  as?: "h2" | "h3";
  id?: string;
  className?: string;
};

export function Em({ children }: { children: ReactNode }) {
  return <em className="font-serif italic text-brand-primary">{children}</em>;
}

export default function SectionHeading({
  eyebrow,
  title,
  lead,
  align = "left",
  as: Heading = "h2",
  id,
  className = "",
}: SectionHeadingProps) {
  const centred = align === "center";
  return (
    <header className={`${centred ? "mx-auto text-center" : ""} max-w-3xl ${className}`.trim()}>
      {eyebrow ? <p className="type-eyebrow text-brand-accent">{eyebrow}</p> : null}
      <Heading id={id} className={`type-heading text-brand-ink ${eyebrow ? "mt-2" : ""}`}>
        {title}
      </Heading>
      {lead ? (
        <p className={`type-lead mt-4 text-brand-gray ${centred ? "mx-auto" : ""} max-w-2xl`}>{lead}</p>
      ) : null}
    </header>
  );
}
