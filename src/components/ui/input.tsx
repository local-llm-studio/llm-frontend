import type * as React from "react";
import { cn } from "@/lib/utils";

const field = "w-full rounded-lg border border-line bg-panel-2 px-2.5 py-1.5 text-ink placeholder:text-mute focus-visible:border-acc";

export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return <input className={cn(field, className)} {...props} />;
}

export function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return <textarea className={cn(field, "resize-none", className)} {...props} />;
}

// A select is as wide as its longest option. Phones and narrow windows: full width, and its options
// no longer count for its size (contain: inline-size), so a long model name cannot widen the page.
export function Select({ className, ...props }: React.ComponentProps<"select">) {
  return <select className={cn(field, "w-auto max-w-full max-[899px]:w-full max-[899px]:[contain:inline-size]", className)} {...props} />;
}
