import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import type * as React from "react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 rounded-md border text-sm whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-45",
  {
    variants: {
      variant: {
        default: "border-line bg-panel hover:border-acc",
        primary: "border-acc bg-acc font-semibold text-acc-ink hover:opacity-90",
        ghost: "border-transparent bg-transparent hover:bg-acc-soft",
        danger: "border-transparent bg-transparent text-rec hover:bg-acc-soft",
      },
      size: {
        default: "px-2.5 py-1",
        sm: "px-2 py-0.5 text-xs",
        icon: "size-11 p-0",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "button";
  return <Comp className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
