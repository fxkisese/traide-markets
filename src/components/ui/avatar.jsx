import * as React from "react";
import { cn } from "@/lib/utils";

/** @type {React.ForwardRefRenderFunction<HTMLDivElement, { className?: string; children?: React.ReactNode; [key: string]: any }>} */
const AvatarImpl = ({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("relative inline-flex h-10 w-10 overflow-hidden rounded-full bg-slate-800", className)}
    {...props}
  />
);

/** @type {React.ForwardRefRenderFunction<HTMLImageElement, React.ImgHTMLAttributes<HTMLImageElement>>} */
const AvatarImageImpl = ({ className, ...props }, ref) => (
  <img
    ref={ref}
    className={cn("h-full w-full object-cover", className)}
    {...props}
  />
);

/** @type {React.ForwardRefRenderFunction<HTMLDivElement, { className?: string; children?: React.ReactNode; [key: string]: any }>} */
const AvatarFallbackImpl = ({ className, children, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex h-full w-full items-center justify-center bg-slate-700 text-xs font-semibold uppercase text-slate-200", className)}
    {...props}
  >
    {children}
  </div>
);

const Avatar = React.forwardRef(AvatarImpl);
const AvatarImage = React.forwardRef(AvatarImageImpl);
const AvatarFallback = React.forwardRef(AvatarFallbackImpl);

Avatar.displayName = "Avatar";
AvatarImage.displayName = "AvatarImage";
AvatarFallback.displayName = "AvatarFallback";

export { Avatar, AvatarFallback, AvatarImage };
