import * as React from "react";
import { cn } from "@/lib/utils";

/** @type {React.ForwardRefRenderFunction<HTMLDivElement, { className?: string; children?: React.ReactNode; [key: string]: any }>} */
const CardImpl = ({ className, children, ...props }, ref) =>
  <div ref={ref} className={cn("rounded-2xl border border-slate-800 bg-slate-900 shadow-sm", className)} {...props}>
    {children}
  </div>;

/** @type {React.ForwardRefRenderFunction<HTMLDivElement, { className?: string; children?: React.ReactNode; [key: string]: any }>} */
const CardHeaderImpl = ({ className, children, ...props }, ref) =>
  <div ref={ref} className={cn("flex items-start justify-between gap-4 p-4", className)} {...props}>
    {children}
  </div>;

/** @type {React.ForwardRefRenderFunction<HTMLHeadingElement, { className?: string; children?: React.ReactNode; [key: string]: any }>} */
const CardTitleImpl = ({ className, children, ...props }, ref) =>
  <h2 ref={ref} className={cn("text-lg font-semibold text-white", className)} {...props}>
    {children}
  </h2>;

/** @type {React.ForwardRefRenderFunction<HTMLDivElement, { className?: string; children?: React.ReactNode; [key: string]: any }>} */
const CardContentImpl = ({ className, children, ...props }, ref) =>
  <div ref={ref} className={cn("p-4", className)} {...props}>
    {children}
  </div>;

const Card = React.forwardRef(CardImpl);
const CardHeader = React.forwardRef(CardHeaderImpl);
const CardTitle = React.forwardRef(CardTitleImpl);
const CardContent = React.forwardRef(CardContentImpl);

Card.displayName = "Card";
CardHeader.displayName = "CardHeader";
CardTitle.displayName = "CardTitle";
CardContent.displayName = "CardContent";

export { Card, CardHeader, CardTitle, CardContent };
