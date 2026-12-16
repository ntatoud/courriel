export const Logo = ({
  label,
  className,
}: {
  readonly label: string;
  readonly className?: string | undefined;
}) => (
  <span
    className={`font-logo font-extrabold tracking-tight ${className ?? ""}`}
  >
    {label}
  </span>
);
