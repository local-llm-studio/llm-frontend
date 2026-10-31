import type * as React from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: React.ComponentProps<"section">) {
  return <section className={cn("rounded-xl border border-line bg-panel p-4 shadow-card", className)} {...props} />;
}

export function CardTitle({ className, ...props }: React.ComponentProps<"h3">) {
  return <h3 className={cn("mb-2 text-[14px] font-semibold text-ink", className)} {...props} />;
}

export function Pill({
  className,
  tone = "default",
  ...props
}: React.ComponentProps<"span"> & { tone?: "default" | "ok" | "warn" }) {
  const tones = { default: "border-line text-mute", ok: "border-ok text-ok", warn: "border-warn text-warn" };
  return (
    <span
      className={cn("rounded-full border px-2.5 py-px text-xs whitespace-nowrap", tones[tone], className)}
      {...props}
    />
  );
}
