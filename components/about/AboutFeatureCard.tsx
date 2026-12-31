"use client";

import Image from "next/image";
import AnimatedSlideIn from "@/components/home/AnimatedSlideIn";

type AboutFeatureCardProps = {
  title: string;
  description: string;
  icon: string;
  className?: string;
  animationDirection?: "left" | "right" | "up" | "down";
  animationDelay?: number;
};

export default function AboutFeatureCard({
  title,
  description,
  icon,
  className = "",
  animationDirection = "up",
  animationDelay = 0,
}: AboutFeatureCardProps) {
  return (
    <AnimatedSlideIn
      direction={animationDirection}
      delay={animationDelay}
      threshold={0.2}
      className={className}
    >
      <article className="glass-flat flex items-center gap-4 rounded-3xl px-4 py-4 sm:px-6">
        <Image
          src={icon}
          alt=""
          width={32}
          height={32}
          className="h-8 w-8 shrink-0 sm:h-10 sm:w-9"
        />
        <div className="min-w-0">
          <h3 className="type-body font-semibold text-brand-ink">
            {title}
          </h3>
          <p className="type-small text-brand-gray">
            {description}
          </p>
        </div>
      </article>
    </AnimatedSlideIn>
  );
}
