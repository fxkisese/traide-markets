import * as React from "react";

const Dialog = ({ children, ...props }) => <div {...props}>{children}</div>;
const DialogContent = ({ children, ...props }) => <div {...props}>{children}</div>;
const DialogHeader = ({ children, ...props }) => <div {...props}>{children}</div>;
const DialogTitle = ({ children, ...props }) => <h2 {...props}>{children}</h2>;

export { Dialog, DialogContent, DialogHeader, DialogTitle };
