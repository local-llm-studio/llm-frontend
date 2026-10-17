// "Download" under an answer (Phase 11 item 87): the answer as Markdown, Word, HTML or PDF, and
// its tables as Excel or CSV. Everything is made in the browser from the answer on screen.
import { Download } from "lucide-react";
import { useTranslation } from "react-i18next";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { baseName, csv, htmlDocument, printDocument, saveBlob, tableRows } from "@/lib/exportAnswer";

// Word and Excel need large libraries: loaded on the first download
const office = () => import("@/lib/exportOffice");

export function DownloadMenu({ text, body }: { text: string; body: React.RefObject<HTMLDivElement | null> }) {
  const { t } = useTranslation();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t("download.menu")}
        title={t("download.menu")}
        className="inline-flex size-7 items-center justify-center rounded-md text-mute hover:bg-acc-soft hover:text-ink focus-visible:outline-2 focus-visible:outline-acc [@media(hover:none)]:size-9 [&_svg]:size-4"
      >
        <Download aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DownloadItems text={text} body={body} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The formats, as menu rows (also the "Download" submenu of an answer's ⋯ menu). */
export function DownloadItems({ text, body }: { text: string; body: React.RefObject<HTMLDivElement | null> }) {
  const { t } = useTranslation();
  const name = baseName(text);
  const tables = () => [...(body.current?.querySelectorAll("table") ?? [])];
  const withBody = (fn: (el: HTMLDivElement) => void | Promise<void>) => () => {
    if (body.current) void fn(body.current);
  };
  return (
    <>
        <DropdownMenuItem onSelect={() => saveBlob(new Blob([text], { type: "text/markdown;charset=utf-8" }), `${name}.md`)}>
          {t("download.markdown")}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={withBody(async (el) => saveBlob(await (await office()).docxBlob(el), `${name}.docx`))}>{t("download.word")}</DropdownMenuItem>
        <DropdownMenuItem onSelect={withBody((el) => saveBlob(new Blob([htmlDocument(el, name)], { type: "text/html;charset=utf-8" }), `${name}.html`))}>
          {t("download.html")}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={withBody((el) => printDocument(htmlDocument(el, name)))}>{t("download.pdf")}</DropdownMenuItem>
        {tables().length > 0 && (
          <>
            <DropdownMenuItem onSelect={() => void office().then((o) => o.tablesXlsx(tables())).then((b) => saveBlob(b, `${name}.xlsx`))}>
              {t("download.excel", { count: tables().length })}
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() =>
                tables().forEach((tb, i) =>
                  saveBlob(new Blob([csv(tableRows(tb))], { type: "text/csv;charset=utf-8" }), `${name}${tables().length > 1 ? `-${i + 1}` : ""}.csv`),
                )
              }
            >
              {t("download.csv", { count: tables().length })}
            </DropdownMenuItem>
          </>
        )}
    </>
  );
}
