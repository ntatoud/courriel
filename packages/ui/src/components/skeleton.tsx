import { cn } from "cn";

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn(
        "bg-foreground/8 animate-pulse rounded-2xl motion-reduce:animate-none",
        className
      )}
      {...props}
    />
  );
}

export { Skeleton };
