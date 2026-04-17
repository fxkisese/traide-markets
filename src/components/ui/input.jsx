import * as React from "react";
import { cn } from "@/lib/utils";

/** @type {React.ForwardRefRenderFunction<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>} */
const InputImpl = ({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "block w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20",
      className
    )}
    {...props}
  />
);

const Input = React.forwardRef(InputImpl);
Input.displayName = "Input";

export { Input };
