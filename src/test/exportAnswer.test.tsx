import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Markdown } from "@/components/chat/Markdown";
import { baseName, cleanClone, csv, htmlDocument, tableRows } from "@/lib/exportAnswer";
import { docxBlob, tablesXlsx } from "@/lib/exportOffice";

const ANSWER = "# Rice plan\n\nPlant in **June**.\n\n| Month | Kg |\n|---|---|\n| June | 120 |\n| ຕຸລາ | =SUM(A1) |\n\n```html\n<b>x</b>\n```";

function drawn() {
  const { container } = render(<Markdown text={ANSWER} />);
  return container;
}

describe("downloads from an answer (Phase 11 item 87)", () => {
  it("leaves out the buttons and keeps the content", () => {
    const copy = cleanClone(drawn());
    expect(copy.querySelector("button")).toBeNull();
    expect(copy.querySelector("h1")?.textContent).toBe("Rice plan");
    expect(copy.querySelector("table")).not.toBeNull();
  });

  it("makes a standalone HTML page that blocks scripts and remote loads", () => {
    const html = htmlDocument(drawn(), 'Rice "plan" <1>');
    expect(html).toContain("Content-Security-Policy");
    expect(html).toContain("default-src 'none'");
    expect(html).toContain("<title>Rice &quot;plan&quot; &lt;1&gt;</title>");
    expect(html).not.toContain("<script");
  });

  it("writes tables as CSV for Excel: UTF-8 mark, quoting, no formulas", () => {
    const rows = tableRows(drawn().querySelector("table") as HTMLTableElement);
    expect(rows).toEqual([["Month", "Kg"], ["June", "120"], ["ຕຸລາ", "=SUM(A1)"]]);
    expect(csv(rows)).toBe('﻿Month,Kg\r\nJune,120\r\nຕຸລາ,"\'=SUM(A1)"\r\n');
    expect(csv([['a "b", c']])).toBe('﻿"a ""b"", c"\r\n');
  });

  it("builds Word and Excel files", async () => {
    const el = drawn();
    const word = await docxBlob(el);
    const excel = await tablesXlsx([...el.querySelectorAll("table")]);
    // both are zip files ("PK")
    for (const b of [word, excel]) expect(new Uint8Array(await b.arrayBuffer()).slice(0, 2)).toEqual(new Uint8Array([0x50, 0x4b]));
  });

  it("names the file from the first words", () => {
    expect(baseName("# Rice plan: June / July?\nmore")).toBe("Rice plan June July");
    expect(baseName("***")).toBe("answer");
  });
});
