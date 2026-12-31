import Image from "next/image";

import Glass from "@/components/design/Glass";
import BrandIllustration, {
  type BrandIllustrationName,
} from "@/components/illustration/BrandIllustration";

type TrustPrivacyCardProps = {
  title: string;
  description: string;
  icon?: string;
  /**
   * HANDOVER-23 §1.2 — an inline drawing instead of a raster file. Used by
   * the card that had neither: the layout reserves space under the copy for
   * an overhanging illustration, and one card was leaving it empty.
   */
  illustration?: BrandIllustrationName;
};

export default function TrustPrivacyCard({
  title,
  description,
  icon,
  illustration,
}: TrustPrivacyCardProps) {
  return (
    <Glass as="article" level={2} flat className="relative flex w-full flex-col items-center overflow-visible px-6 pb-16 pt-8 text-center transition-transform duration-300 hover:-translate-y-1 motion-reduce:transition-none sm:min-h-88 sm:pb-24 lg:min-h-96">
      <h3 className="type-card-title">{title}</h3>
      <p className="type-body mt-2 flex-1 text-brand-ink">
        {description}
      </p>
      {icon || illustration ? (
        <div className="pointer-events-none absolute bottom-0 left-1/2 z-10 -translate-x-1/2 translate-y-1/2 [&>img]:relative [&>img]:z-10 [&>svg]:relative [&>svg]:z-10">
          {icon ? (
            <Image
              src={icon}
              alt=""
              width={396}
              height={459}
              className="h-24 w-auto sm:h-48"
            />
          ) : (
            <BrandIllustration name={illustration!} />
          )}
          {/* Ground shadow (23 Nov): seats the icon without reading as a
              second object. Scales with the icon box, so it fits all three. */}
          <span aria-hidden className="gr-icon-shadow" />
        </div>
      ) : null}
    </Glass>
  );
}
