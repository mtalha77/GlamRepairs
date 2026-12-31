"use client";

import AnimatedSlideIn from "@/components/home/AnimatedSlideIn";
import SectionHeading, { Em } from "@/components/design/SectionHeading";

export default function ProblemSectionHeader() {
  return (
    <AnimatedSlideIn direction="left">
      <SectionHeading
        title={
          <>
            The <Em>problem</Em>
          </>
        }
        lead="Good skin advice shouldn't require a clinic appointment."
      />
    </AnimatedSlideIn>
  );
}
