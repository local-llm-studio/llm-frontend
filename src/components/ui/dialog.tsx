import { Dialog as D } from "radix-ui";
import type * as React from "react";
import { cn } from "@/lib/utils";

export const Dialog = D.Root;
export const DialogClose = D.Close;

/** Modal panel styled like the mockup's <dialog>: header, body, sticky footer. */
export function DialogContent({
  title,
  description,
  className,
  children,
  footer,
  ...props
}: React.ComponentProps<typeof D.Content> & { title: string; description?: string; footer?: React.ReactNode }) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-40 bg-[rgba(10,16,22,.55)]" />
      <D.Content
        className={cn(
          "fixed top-1/2 left-1/2 z-50 flex max-h-[90vh] w-[min(440px,94vw)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-line bg-panel text-ink shadow-pop",
          className,
        )}
        {...props}
      >
        <div className="border-b border-line px-[18px] py-3.5">
          <D.Title className="text-base font-semibold wrap-anywhere">{title}</D.Title>
          {description ? (
            <D.Description className="text-[12.5px] text-mute wrap-anywhere">{description}</D.Description>
          ) : (
            <D.Description className="sr-only">{title}</D.Description>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-auto">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line px-[18px] py-3">{footer}</div>}
      </D.Content>
    </D.Portal>
  );
}
