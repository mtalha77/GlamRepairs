import Image from "next/image";

import Glass from "@/components/design/Glass";

export type ProblemCardProps = {
  icon: string;
  title: string;
  description: string;
  /**
   * Kept for callers. HANDOVER-89: every card is the level 2 glass card;
   * the old purple and cream fills are gone.
   */
  variant?: "purple" | "cream";
  className?: string;
};

export default function ProblemCard({ icon, title, description, className = "" }: ProblemCardProps) {
  return (
    <Glass as="article" level={2} flat className={`flex flex-col items-center p-6 text-center ${className}`}>
      <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-white">
        <Image src={icon} alt="" width={32} height={32} className="h-8 w-auto" />
      </div>
      <h3 className="type-card-title mt-4">{title}</h3>
      <p className="type-body mt-2 text-brand-ink">{description}</p>
    </Glass>
  );
}
