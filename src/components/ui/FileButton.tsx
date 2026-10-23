// A file picker that looks like the app's buttons: the browser's own "Choose File / No file
// chosen" box is hidden, and the name of the chosen file is shown next to the button.
import { Paperclip } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";

export function FileButton({
  label,
  accept,
  disabled,
  onFile,
}: {
  label: string;
  accept: string;
  disabled?: boolean;
  onFile: (file: File) => void;
}) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [name, setName] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Button type="button" size="sm" disabled={disabled} onClick={() => input.current?.click()}>
        <Paperclip aria-hidden className="size-3.5" />
        {label}
      </Button>
      <span className="text-mute wrap-anywhere">{name ?? t("fileButton.none")}</span>
      <input
        ref={input}
        type="file"
        accept={accept}
        className="hidden"
        aria-label={label}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          setName(file.name);
          onFile(file);
        }}
      />
    </span>
  );
}
