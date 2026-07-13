import * as React from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

const Dialog = ({
  open,
  onOpenChange,
  children,
  className = "",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
  className?: string;
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/50 transition-opacity"
        onClick={() => onOpenChange(false)}
      />
      <div className={cn(
        "relative bg-background rounded-lg shadow-xl w-full max-w-lg max-h-[calc(100dvh-2rem)] overflow-auto animate-in fade-in zoom-in-95 duration-200",
        className
      )}>
        {children}
      </div>
    </div>
  );
};

const DialogHeader = ({ children }: { children: React.ReactNode }) => (
  <div className="flex items-center justify-between px-6 py-4 border-b">
    {children}
  </div>
);

const DialogTitle = ({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) => (
  <h3 className={`text-lg font-semibold ${className}`}>{children}</h3>
);

const DialogClose = ({
  onClick,
  className = "",
}: {
  onClick: () => void;
  className?: string;
}) => (
  <button
    onClick={onClick}
    className={cn(
      "p-1 rounded-md hover:bg-muted transition-colors",
      className
    )}
  >
    <X className="h-5 w-5" />
  </button>
);

const DialogContent = ({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) => (
  <div className={`p-6 ${className}`}>{children}</div>
);

const DialogFooter = ({ children }: { children: React.ReactNode }) => (
  <div className="flex items-center justify-end gap-3 px-6 py-4 border-t">
    {children}
  </div>
);

const DialogDescription = ({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) => (
  <p className={`text-sm text-muted-foreground ${className}`}>{children}</p>
);

export { Dialog, DialogHeader, DialogTitle, DialogClose, DialogContent, DialogFooter, DialogDescription };
