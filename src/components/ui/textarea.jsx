import * as React from "react";
import { cn } from "@/lib/utils";

/** @type {React.ForwardRefRenderFunction<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>} */
const TextareaImpl = ({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "min-h-[80px] w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20",
      className
    )}
    {...props}
  />
);

const Textarea = React.forwardRef(TextareaImpl);
Textarea.displayName = "Textarea";

export { Textarea };
