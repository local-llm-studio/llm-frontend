import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Copies text to the clipboard and shows "Copied" for a moment (announced to screen readers). */
export function CopyButton({
  text,
  label,
  className,
  variant = "default",
}: {
  text: string | (() => Promise<string>);
  label?: string;
  className?: string;
  variant?: "default" | "code";
}) {
  const { t } = useTranslation();
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    if (state === "idle") return;
    const id = setTimeout(() => setState("idle"), 1500);
    return () => clearTimeout(id);
  }, [state]);

  const copy = async () => {
    try {
      const value = typeof text === "string" ? text : await text();
      await navigator.clipboard.writeText(value);
      setState("copied");
    } catch {
      setState("failed");
    }
  };

  const shown = state === "copied" ? t("common.copied") : state === "failed" ? t("common.copyFailed") : (label ?? t("common.copy"));
  return (
    <Button
      size="sm"
      onClick={() => void copy()}
      aria-live="polite"
      className={cn(
        variant === "code" && "border-[#3b4b59] bg-transparent text-code-ink hover:border-code-ink",
        className,
      )}
    >
      {shown}
    </Button>
  );
}
