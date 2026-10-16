import { ChevronRight, Ellipsis, Folder, FolderCog } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { type ChatFolder, useDeleteFolder, useRenameFolder } from "@/api/folders";
import type { ChatSummary } from "@/api/types";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { ProjectDialog } from "./ProjectDialog";

/** One folder in the chat list: a row that opens and closes, its chats, and a ⋯ menu (rename,
 * delete). `renaming` starts in the name field (a folder just made). */
export function FolderSection({
  folder,
  chats,
  row,
  renaming,
  onRenamed,
}: {
  folder: ChatFolder;
  chats: ChatSummary[];
  row: (c: ChatSummary) => React.ReactNode;
  renaming: boolean;
  onRenamed: () => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(true);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(folder.name);
  const [project, setProject] = useState(false);
  const isProject = !!folder.instructions || folder.document_ids != null;
  const rename = useRenameFolder();
  const remove = useDeleteFolder();
  const naming = editing || renaming;

  const save = () => {
    const name = draft.trim();
    if (name && name !== folder.name) rename.mutate({ id: folder.id, name });
    else setDraft(folder.name);
    setEditing(false);
    onRenamed();
  };

  return (
    <section aria-label={folder.name} className="mt-1">
      <div className="group relative mx-2 flex items-center rounded-md hover:bg-acc-soft/60">
        {naming ? (
          <Input
            autoFocus
            aria-label={t("folders.nameLabel")}
            className="m-0.5 h-7 w-full"
            maxLength={80}
            value={draft}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={save}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) save();
              else if (e.key === "Escape") {
                setDraft(folder.name);
                setEditing(false);
                onRenamed();
              }
            }}
          />
        ) : (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className="flex min-w-0 flex-1 items-center gap-1.5 rounded-md py-1.5 pr-9 pl-1.5 text-left"
          >
            <ChevronRight aria-hidden className={cn("size-4 shrink-0 text-mute transition-transform motion-reduce:transition-none", open && "rotate-90")} />
            {isProject ? (
              <FolderCog aria-label={t("project.badge")} className="size-4 shrink-0 text-acc" />
            ) : (
              <Folder aria-hidden className="size-4 shrink-0 text-mute" />
            )}
            <span className="truncate">{folder.name}</span>
            <span className="text-xs text-mute">{chats.length}</span>
          </button>
        )}
        {!naming && (
          <DropdownMenu>
            <DropdownMenuTrigger
              className="absolute top-1 right-1 rounded px-1.5 py-0.5 text-mute opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 hover:bg-panel focus-visible:opacity-100 data-[state=open]:bg-panel data-[state=open]:opacity-100 [@media(hover:none)]:opacity-100"
              aria-label={t("folders.menu", { name: folder.name })}
            >
              <Ellipsis aria-hidden className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem
                onSelect={() => {
                  setDraft(folder.name);
                  setEditing(true);
                }}
              >
                {t("folders.rename")}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setProject(true)}>{t("project.open")}</DropdownMenuItem>
              {/* the chats stay: they move out of the folder, so no confirmation is needed */}
              <DropdownMenuItem danger title={t("folders.deleteHint")} onSelect={() => remove.mutate(folder.id)}>
                {t("folders.delete")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {project && <ProjectDialog folder={folder} onClose={() => setProject(false)} />}
      {open && chats.length > 0 && <ul className="ml-3">{chats.map(row)}</ul>}
      {open && chats.length === 0 && <p className="ml-9 py-1 text-xs text-mute wrap-anywhere">{t("folders.empty")}</p>}
    </section>
  );
}
