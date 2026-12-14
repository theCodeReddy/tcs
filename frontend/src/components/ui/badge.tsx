import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12px] font-semibold tracking-wide transition-colors",
  {
    variants: {
      variant: {
        default: "border-[#3B82F6]/30 bg-[#2563EB]/15 text-[#60A5FA]",
        secondary: "border-white/10 bg-secondary text-secondary-foreground",
        destructive: "border-[#EF4444]/35 bg-[#EF4444]/15 text-[#FCA5A5]",
        success: "border-[#22C55E]/35 bg-[#22C55E]/15 text-[#4ADE80]",
        warning: "border-[#F59E0B]/35 bg-[#F59E0B]/15 text-[#FCD34D]",
        info: "border-[#38BDF8]/35 bg-[#38BDF8]/15 text-[#38BDF8]",
        outline: "border-black/15 dark:border-white/[0.12] text-foreground",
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
