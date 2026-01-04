import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-primary text-primary-foreground hover:bg-primary/80",
        secondary:
          "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80",
        destructive:
          "border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/80",
        outline: "text-foreground",
        // Task state variants
        pending: "border-transparent bg-pending/10 text-pending dark:bg-pending/20",
        running: "border-transparent bg-running/10 text-running dark:bg-running/20",
        paused: "border-transparent bg-paused/10 text-paused dark:bg-paused/20",
        interrupted: "border-transparent bg-interrupted/10 text-interrupted dark:bg-interrupted/20",
        completed: "border-transparent bg-completed/10 text-completed dark:bg-completed/20",
        failed: "border-transparent bg-failed/10 text-failed dark:bg-failed/20",
        cancelled: "border-transparent bg-cancelled/10 text-cancelled dark:bg-cancelled/20",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };

