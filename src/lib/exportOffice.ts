// Word and Excel files from an answer (Phase 11 item 87), loaded only when one is downloaded.
import {
  AlignmentType,
  Document,
  HeadingLevel,
  LevelFormat,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import writeXlsxFile from "write-excel-file/browser";
import { cleanClone, tableRows } from "./exportAnswer";

const NUMBER = /^-?\d+(?:\.\d+)?$/;

export async function tablesXlsx(tables: HTMLTableElement[]): Promise<Blob> {
  const sheets = tables.map((t, i) => ({
    sheet: `Table ${i + 1}`,
    data: tableRows(t).map((row, r) =>
      row.map((v) => (r > 0 && NUMBER.test(v) ? { value: Number(v), type: Number } : { value: v, type: String, fontWeight: r === 0 ? ("bold" as const) : undefined })),
    ),
  }));
  return writeXlsxFile(sheets).toBlob();
}

// --- Word --------------------------------------------------------------------------------

type Runs = { text: string; bold?: boolean; italics?: boolean; code?: boolean }[];

function runs(node: Node, style: Omit<Runs[number], "text"> = {}): Runs {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent ? [{ text: node.textContent, ...style }] : [];
  if (!(node instanceof HTMLElement)) return [];
  const tag = node.tagName.toLowerCase();
  if (tag === "br") return [{ text: "\n", ...style }];
  const next = {
    ...style,
    ...(tag === "strong" || tag === "b" || tag === "th" ? { bold: true } : {}),
    ...(tag === "em" || tag === "i" ? { italics: true } : {}),
    ...(tag === "code" ? { code: true } : {}),
  };
  if (tag === "a") {
    const href = node.getAttribute("href");
    const inner = [...node.childNodes].flatMap((c) => runs(c, next));
    return href && href !== node.textContent ? [...inner, { text: ` (${href})`, ...next }] : inner;
  }
  if (tag === "svg") return [{ text: "[diagram]", ...next }];
  return [...node.childNodes].flatMap((c) => runs(c, next));
}

function textRuns(r: Runs): TextRun[] {
  return r.flatMap((x) =>
    x.text.split("\n").map((part, i) => new TextRun({ text: part, bold: x.bold, italics: x.italics, font: x.code ? "Consolas" : undefined, break: i > 0 ? 1 : undefined })),
  );
}

const HEADINGS: Record<string, (typeof HeadingLevel)[keyof typeof HeadingLevel]> = {
  h1: HeadingLevel.HEADING_1,
  h2: HeadingLevel.HEADING_2,
  h3: HeadingLevel.HEADING_3,
  h4: HeadingLevel.HEADING_4,
};

function blocks(el: Element, listLevel = 0): (Paragraph | Table)[] {
  const out: (Paragraph | Table)[] = [];
  for (const node of el.children) {
    const tag = node.tagName.toLowerCase();
    if (HEADINGS[tag]) out.push(new Paragraph({ heading: HEADINGS[tag], children: textRuns(runs(node)) }));
    else if (tag === "p" || tag === "blockquote") out.push(new Paragraph({ children: textRuns(runs(node)), indent: tag === "blockquote" ? { left: 360 } : undefined }));
    else if (tag === "pre") {
      for (const line of (node.textContent ?? "").replace(/\n$/, "").split("\n"))
        out.push(new Paragraph({ children: [new TextRun({ text: line, font: "Consolas", size: 20 })] }));
    } else if (tag === "ul" || tag === "ol") {
      for (const li of node.children) {
        const own = [...li.childNodes].filter((c) => !(c instanceof HTMLElement && ["ul", "ol"].includes(c.tagName.toLowerCase())));
        out.push(
          new Paragraph({
            children: textRuns(own.flatMap((c) => runs(c))),
            ...(tag === "ul" ? { bullet: { level: listLevel } } : { numbering: { reference: "numbers", level: listLevel } }),
          }),
        );
        for (const sub of li.children) if (["ul", "ol"].includes(sub.tagName.toLowerCase())) out.push(...blocks({ children: [sub] } as unknown as Element, listLevel + 1));
      }
    } else if (tag === "table") {
      const rows = [...(node as HTMLTableElement).rows];
      out.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: rows.map((r) => new TableRow({ children: [...r.cells].map((c) => new TableCell({ children: [new Paragraph({ children: textRuns(runs(c)) })] })) })),
        }),
      );
    } else if (tag === "hr") out.push(new Paragraph({ text: "", border: { bottom: { style: "single", size: 6, color: "C9D1D9", space: 1 } } }));
    else if (node.children.length) out.push(...blocks(node, listLevel));
    else if (node.textContent?.trim()) out.push(new Paragraph({ children: textRuns(runs(node)) }));
  }
  return out;
}

export async function docxBlob(container: HTMLElement): Promise<Blob> {
  const doc = new Document({
    numbering: {
      config: [
        {
          reference: "numbers",
          levels: [0, 1, 2].map((level) => ({ level, format: LevelFormat.DECIMAL, text: `%${level + 1}.`, alignment: AlignmentType.START, style: { paragraph: { indent: { left: 720 * (level + 1), hanging: 360 } } } })),
        },
      ],
    },
    styles: { default: { document: { run: { font: "Noto Sans" } } } },
    sections: [{ children: blocks(cleanClone(container)) }],
  });
  return Packer.toBlob(doc);
}
