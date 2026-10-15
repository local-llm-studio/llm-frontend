import type * as React from "react";
import { cn } from "@/lib/utils";

/** A small icon-only button under a message. The label is both the screen-reader name and the
 * hover tooltip, so the icon never stands alone. */
export function IconButton({
  label,
  pressed,
  shortcut,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<"button">, "aria-label" | "title"> & { label: string; pressed?: boolean; shortcut?: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={shortcut ? `${label} (${shortcut})` : label}
      aria-keyshortcuts={shortcut}
      aria-pressed={pressed}
      className={cn(
        "inline-flex size-7 items-center justify-center rounded-md text-mute transition-colors hover:bg-acc-soft hover:text-ink",
        "focus-visible:outline-2 focus-visible:outline-acc disabled:cursor-not-allowed disabled:opacity-45",
        "aria-pressed:text-acc [@media(hover:none)]:size-9 [&_svg]:size-4",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

/** Shown when the message is hovered or has keyboard focus (or an open menu); always shown on
 * touch screens, which have no hover. */
export const revealOnHover =
  "opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 has-[[data-state=open]]:opacity-100 motion-reduce:transition-none [@media(hover:none)]:opacity-100";
