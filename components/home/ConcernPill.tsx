import Image from "next/image";

type ConcernPillProps = {
  label: string;
  icon: string;
  className?: string;
  widthClassName?: string;
  iconWrapClassName?: string;
  paddingClassName?: string;
  iconWrapSizeClassName?: string;
  iconImageClassName?: string;
  labelClassName?: string;
};

export default function ConcernPill({
  label,
  icon,
  className = "",
  widthClassName = "w-[9.5rem] sm:w-[10.75rem]",
  iconWrapClassName = "bg-white",
  paddingClassName = "py-2 pl-2 pr-4 sm:py-2 sm:pl-2 sm:pr-4",
  iconWrapSizeClassName = "h-10 w-9 sm:h-10 sm:w-10",
  iconImageClassName = "h-4.5 w-4.5 sm:h-5 sm:w-5",
  labelClassName = "shrink-0 whitespace-nowrap pl-2 text-xs font-medium tracking-wide text-brand-primary sm:pl-4 sm:text-sm",
}: ConcernPillProps) {
  return (
    <div
      className={`flex items-center rounded-full border border-white/70 bg-white/45 shadow-sm backdrop-blur-md ${paddingClassName} ${widthClassName} ${className}`}
    >
      <span
        className={`flex shrink-0 items-center justify-center rounded-full ${iconWrapSizeClassName} ${iconWrapClassName}`}
      >
        <Image src={icon} alt="" width={22} height={22} className={iconImageClassName} />
      </span>
      <span className={labelClassName}>{label}</span>
    </div>
  );
}
