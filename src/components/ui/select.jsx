import * as React from "react";
import { cn } from "@/lib/utils";

const Select = React.forwardRef(({ className, ...props }, ref) => (
  <div ref={ref} className={cn("relative inline-flex w-full", className)} {...props} />
));

const SelectTrigger = React.forwardRef(({ className, ...props }, ref) => (
  <button
    ref={ref}
    type="button"
    className={cn(
      "inline-flex w-full items-center justify-between rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200",
      className
    )}
    {...props}
  />
));

const SelectValue = React.forwardRef(({ className, ...props }, ref) => (
  <span ref={ref} className={cn("text-slate-200", className)} {...props} />
));

const SelectContent = React.forwardRef(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("absolute z-50 mt-2 w-full rounded-lg border border-slate-800 bg-slate-950 p-2 shadow-lg", className)}
    {...props}
  />
));

const SelectItem = React.forwardRef(({ className, ...props } = {}, ref) => (
  <div
    ref={ref}
    className={cn("cursor-pointer rounded-md px-2 py-2 text-sm text-slate-200 hover:bg-slate-800", className)}
    {...props}
  />
));

Select.displayName = "Select";
SelectTrigger.displayName = "SelectTrigger";
SelectValue.displayName = "SelectValue";
SelectContent.displayName = "SelectContent";
SelectItem.displayName = "SelectItem";

export { Select, SelectTrigger, SelectContent, SelectItem, SelectValue };
