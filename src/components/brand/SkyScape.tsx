import { cn } from "@/lib/utils";

interface SkyScapeProps {
  className?: string;
  compact?: boolean;
}

export function SkyScape({ className, compact = false }: SkyScapeProps) {
  return (
    <div className={cn("sky-scape", compact && "sky-scape-compact", className)}>
      <img
        src="/images/smarttrip-sky-lake-hero.png"
        alt=""
        aria-hidden="true"
        className="sky-scape-image"
      />
    </div>
  );
}
