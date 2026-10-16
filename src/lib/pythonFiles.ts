// The chat's attached files, for Python in the sandbox (Run under a block, and run_python).
import { attachmentUrl } from "@/api/attachments";
import type { Message } from "@/api/types";
import type { PythonFile } from "./pythonSandbox";

const MAX_FILE_BYTES = 20_000_000;

export async function chatFiles(messages: Message[]): Promise<PythonFile[]> {
  const files: PythonFile[] = [];
  for (const a of messages.flatMap((m) => m.attachments ?? [])) {
    if (a.size > MAX_FILE_BYTES || files.some((f) => f.name === a.filename)) continue;
    try {
      const r = await fetch(attachmentUrl(a.id));
      if (r.ok) files.push({ name: a.filename, data: await r.arrayBuffer() });
    } catch {
      /* a file that cannot be read is left out */
    }
  }
  return files;
}
