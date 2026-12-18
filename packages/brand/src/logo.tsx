const ICON_PATH = "/icons/icon.svg";

export const Logo = ({
  label,
  className,
}: {
  readonly label: string;
  readonly className?: string | undefined;
}) => (
  <span
    className={`font-logo inline-flex items-center gap-2 font-extrabold tracking-tight ${className ?? ""}`}
  >
    <img alt="" className="h-lh w-auto shrink-0" src={ICON_PATH} />
    {label}
  </span>
);
