import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { IconButton } from "./IconButton";

/** Copies text to the clipboard and shows "Copied" for a moment (announced to screen readers). */
export function CopyButton({
  text,
  label,
  className,
  variant = "default",
  iconOnly = false,
}: {
  text: string | (() => Promise<string>);
  label?: string;
  className?: string;
  variant?: "default" | "code";
  /** A copy icon (a check once copied); the label is its name and tooltip. */
  iconOnly?: boolean;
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
  if (iconOnly) {
    return (
      <IconButton label={shown} onClick={() => void copy()} aria-live="polite" className={className}>
        {state === "copied" ? <Check aria-hidden /> : <Copy aria-hidden />}
      </IconButton>
    );
  }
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
