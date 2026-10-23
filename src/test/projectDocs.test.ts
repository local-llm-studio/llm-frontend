import { afterEach, describe, expect, it, vi } from "vitest";
import { uploadDocument } from "@/api/knowledge";

afterEach(() => vi.unstubAllGlobals());

describe("a project's own documents", () => {
  it("a file from a project's folder is uploaded as that project's, not for the Documents page", async () => {
    const urls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string) => (urls.push(url), new Response(JSON.stringify({ id: "d1" })))));
    await uploadDocument(new File(["x"], "plan.pdf"), "p1");
    await uploadDocument(new File(["x"], "page.txt"));
    expect(urls).toEqual(["/api/knowledge/documents?filename=plan.pdf&project=p1", "/api/knowledge/documents?filename=page.txt"]);
  });
});
