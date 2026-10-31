import { Check, ChevronRight } from "lucide-react";
import { DropdownMenu as M } from "radix-ui";
import type * as React from "react";
import { cn } from "@/lib/utils";

export const DropdownMenu = M.Root;
export const DropdownMenuTrigger = M.Trigger;

export function DropdownMenuContent({ className, ...props }: React.ComponentProps<typeof M.Content>) {
  return (
    <M.Portal>
      <M.Content
        align="end"
        sideOffset={4}
        className={cn("z-50 grid min-w-[150px] rounded-xl border border-line bg-panel p-1 text-ink shadow-pop", className)}
        {...props}
      />
    </M.Portal>
  );
}

export function DropdownMenuItem({
  className,
  danger,
  ...props
}: React.ComponentProps<typeof M.Item> & { danger?: boolean }) {
  return (
    <M.Item
      className={cn(
        "cursor-pointer rounded-md px-2.5 py-1.5 text-sm outline-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-45 data-[highlighted]:bg-acc-soft",
        danger && "text-rec",
        className,
      )}
      {...props}
    />
  );
}

/** A menu row that switches something on or off (a check mark when on). */
export function DropdownMenuCheckboxItem({ className, children, ...props }: React.ComponentProps<typeof M.CheckboxItem>) {
  return (
    <M.CheckboxItem
      className={cn(
        "flex cursor-pointer items-center gap-2 rounded-md py-1.5 pr-2.5 pl-2 text-sm outline-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-45 data-[highlighted]:bg-acc-soft",
        className,
      )}
      {...props}
    >
      {children}
      <span className="ml-auto flex size-4 items-center justify-center">
        <M.ItemIndicator>
          <Check aria-hidden className="size-4 text-acc" />
        </M.ItemIndicator>
      </span>
    </M.CheckboxItem>
  );
}

export function DropdownMenuSeparator({ className, ...props }: React.ComponentProps<typeof M.Separator>) {
  return <M.Separator className={cn("my-1 h-px bg-line", className)} {...props} />;
}

export const DropdownMenuSub = M.Sub;

export function DropdownMenuSubTrigger({ className, children, ...props }: React.ComponentProps<typeof M.SubTrigger>) {
  return (
    <M.SubTrigger
      className={cn(
        "flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 text-sm outline-none data-[highlighted]:bg-acc-soft data-[state=open]:bg-acc-soft",
        className,
      )}
      {...props}
    >
      {children}
      <ChevronRight aria-hidden className="ml-auto size-4 text-mute" />
    </M.SubTrigger>
  );
}

export function DropdownMenuSubContent({ className, ...props }: React.ComponentProps<typeof M.SubContent>) {
  return (
    <M.Portal>
      <M.SubContent
        sideOffset={4}
        className={cn("z-50 grid min-w-[180px] rounded-xl border border-line bg-panel p-1 text-ink shadow-pop", className)}
        {...props}
      />
    </M.Portal>
  );
}
