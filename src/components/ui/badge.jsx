import * as React from "react";
import { cn } from "@/lib/utils";

/** @type {React.ForwardRefRenderFunction<HTMLSpanElement, { className?: string; variant?: string; children?: React.ReactNode; [key: string]: any }>} */
const BadgeImpl = ({ className, variant = "default", children, ...props }, ref) => {
  const variantStyles = {
    default: "bg-slate-800 text-slate-200",
    secondary: "bg-slate-700 text-slate-300",
  };

  return (
    <span ref={ref} className={cn("inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold", variantStyles[variant] ?? variantStyles.default, className)} {...props}>
      {children}
    </span>
  );
};

const Badge = React.forwardRef(BadgeImpl);

Badge.displayName = "Badge";

export { Badge };
