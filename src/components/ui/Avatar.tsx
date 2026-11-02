import { useTranslation } from "react-i18next";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

/** Emojis offered for an AI or a voice. */
export const AVATAR_EMOJIS = [
  "🤖", "🧠", "💬", "📚", "🎓", "🧑‍🏫", "👩‍💻", "🧑‍💼", "🩺", "⚖️",
  "💡", "🔍", "📝", "🌍", "🌾", "📊", "🐘", "🦊", "🐱", "🐶",
  "🐼", "🦉", "🌸", "🌿", "🔥", "⭐", "🎵", "🎤", "🎧", "🗣️",
  "❤️", "😊", "😎", "🍜", "☕", "🏠", "🚀", "🎨", "📈", "🛠️",
]; // prettier-ignore

const box = "grid size-11 shrink-0 place-items-center rounded-xl bg-acc-soft text-lg font-semibold text-acc";

/** The soft square on an AI's or a voice's card: its emoji, else its name's first letter. */
export function Avatar({ name, icon, className, size }: { name: string; icon?: string; className?: string; size?: "sm" }) {
  return (
    <span aria-hidden className={cn(box, icon && "text-2xl", size === "sm" && "size-8 text-sm", size === "sm" && icon && "text-lg", className)}>
      {icon || name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

/** The same square as a button: a click opens the emojis (and "use the first letter"). */
export function AvatarPicker(p: { name: string; icon?: string; size?: "sm"; onPick: (icon: string) => void }) {
  const { name, icon, onPick } = p;
  const { t } = useTranslation();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t("avatar.change", { name: name || "AI" })}
        title={t("avatar.change", { name: name || "AI" })}
        className="rounded-xl outline-none transition-shadow hover:ring-2 hover:ring-acc focus-visible:ring-2 focus-visible:ring-acc"
      >
        <Avatar name={name} icon={icon} size={p.size} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-[300px]">
        <div className="grid grid-cols-8 gap-0.5 p-1">
          {AVATAR_EMOJIS.map((e) => (
            <DropdownMenuItem
              key={e}
              aria-label={e}
              className={cn("grid place-items-center px-0 text-xl", e === icon && "bg-acc-soft")}
              onSelect={() => onPick(e)}
            >
              {e}
            </DropdownMenuItem>
          ))}
        </div>
        <DropdownMenuItem disabled={!icon} onSelect={() => onPick("")}>
          {t("avatar.letter")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
