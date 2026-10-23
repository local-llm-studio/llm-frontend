import { useState } from "react";
import { useTranslation } from "react-i18next";
import { type ChatFolder, useUpdateProject } from "@/api/folders";
import { useDocuments } from "@/api/knowledge";
import { errorMessage } from "@/api/client";
import { FolderPicker } from "@/components/shell/FolderPicker";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/input";

/** A chat folder as a project (Phase 11 item 86): instructions for all its chats, and the
 * Knowledge documents its chats search when "Use my documents" is on. */
export function ProjectDialog({ folder, onClose }: { folder: ChatFolder; onClose: () => void }) {
  const { t } = useTranslation();
  const listed = useDocuments(true, folder.id).data;
  const docs = Array.isArray(listed) ? listed : [];
  const update = useUpdateProject();
  const [instructions, setInstructions] = useState(folder.instructions ?? "");
  const [all, setAll] = useState(folder.document_ids == null);
  const [chosen, setChosen] = useState<string[]>(folder.document_ids ?? []);
  const [root, setRoot] = useState(folder.root_path ?? "");

  const save = () =>
    update.mutate(
      {
        id: folder.id,
        instructions,
        ...(all ? { all_documents: true } : { document_ids: chosen }),
        ...(root.trim() !== (folder.root_path ?? "") ? { root_path: root.trim() } : {}),
      },
      { onSuccess: onClose },
    );

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        title={t("project.title", { name: folder.name })}
        description={t("project.intro")}
        className="w-[min(560px,94vw)]"
        footer={
          <>
            <DialogClose asChild>
              <Button>{t("common.cancel")}</Button>
            </DialogClose>
            <Button variant="primary" disabled={update.isPending} onClick={save}>
              {t("common.save")}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 px-[18px] py-3 text-[12.5px]">
          <label className="grid gap-1">
            <span className="font-semibold">{t("project.instructions")}</span>
            <Textarea
              rows={6}
              maxLength={4000}
              placeholder={t("project.instructionsPlaceholder")}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
            />
          </label>
          <fieldset className="grid gap-1">
            <legend className="font-semibold">{t("project.documents")}</legend>
            <label className="flex items-center gap-2">
              <input type="radio" name="docs" checked={all} onChange={() => setAll(true)} />
              {t("project.allDocuments")}
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" name="docs" checked={!all} onChange={() => setAll(false)} />
              {t("project.someDocuments")}
            </label>
            {!all && (
              <div className="ml-6 grid max-h-48 gap-1 overflow-auto">
                {docs.length === 0 && <span className="text-mute">{t("project.noDocuments")}</span>}
                {docs.map((d) => (
                  <label key={d.id} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={chosen.includes(d.id)}
                      onChange={(e) => setChosen(e.target.checked ? [...chosen, d.id] : chosen.filter((x) => x !== d.id))}
                    />
                    <span className="wrap-anywhere">{d.name}</span>
                  </label>
                ))}
              </div>
            )}
            <span className="text-mute wrap-anywhere">{t("project.documentsHint")}</span>
          </fieldset>
          {/* Phase 13 (T-20): a live folder for Agent mode, checked like the Agent's allowed folders */}
          <div className="grid gap-1">
            <span className="font-semibold">{t("project.folder")}</span>
            <FolderPicker value={root} onChange={setRoot} disabled={update.isPending} />
            <span className="text-mute wrap-anywhere">{t("project.folderHint")}</span>
          </div>
          {update.isError && (
            <p role="alert" className="text-rec wrap-anywhere">
              {errorMessage(t, update.error)}
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
