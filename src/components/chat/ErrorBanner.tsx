import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Red banner for errors, amber ("info") for warnings such as an interrupted reply. */
export function ErrorBanner({
  tone = "error",
  children,
  actions,
}: {
  tone?: "error" | "info";
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "mt-2 flex flex-wrap items-center gap-2.5 rounded-md border border-l-4 bg-panel px-3 py-2",
        tone === "error" ? "border-rec" : "border-warn",
      )}
    >
      <span className="min-w-0 flex-1 wrap-anywhere">{children}</span>
      {actions}
    </div>
  );
}
