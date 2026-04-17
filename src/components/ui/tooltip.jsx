import * as React from "react";

const TooltipProvider = ({ children }) => <>{children}</>;
const Tooltip = ({ children }) => <>{children}</>;
const TooltipTrigger = ({ children, ...props }) => <span {...props}>{children}</span>;
const TooltipContent = ({ children, ...props }) => <div {...props}>{children}</div>;

export { Tooltip, TooltipProvider, TooltipTrigger, TooltipContent };
