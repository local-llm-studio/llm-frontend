import { useTranslation } from "react-i18next";
import { useCreateChatFromTemplate, useTemplates } from "@/api/templates";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useUi } from "@/stores/ui";

/** "New chat from a template": the prompt library, next to the New chat button. */
export function TemplateMenu() {
  const { t } = useTranslation();
  const templates = useTemplates();
  const create = useCreateChatFromTemplate();
  const { selectChat, setPage } = useUi();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="rounded-md border border-line bg-panel px-2.5 py-1 text-sm hover:border-acc"
        aria-label={t("templates.newChatFrom")}
        title={t("templates.newChatFrom")}
      >
        ▾
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        {(templates.data ?? []).map((x) => (
          <DropdownMenuItem key={x.id} onSelect={() => create.mutate(x.id, { onSuccess: (c) => selectChat(c.id) })}>
            {x.name}
          </DropdownMenuItem>
        ))}
        <DropdownMenuItem onSelect={() => setPage("templates")}>{t("templates.manage")}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
