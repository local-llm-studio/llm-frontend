// [n] in an answer → a citation mark (Phase 12 item 92). A rehype step: it changes only text
// outside code and links, into <sup data-cite="n">; Markdown.tsx draws it as a button when the
// answer has that source (CiteContext), else as the plain text it was.
import { createContext } from "react";

type Node = { type: string; tagName?: string; value?: string; children?: Node[]; properties?: Record<string, unknown> };

const CITE = /\[(\d{1,2})\]/g;
const SKIP = new Set(["code", "pre", "a", "sup"]);

function split(text: string): Node[] {
  const out: Node[] = [];
  let last = 0;
  for (const m of text.matchAll(CITE)) {
    if (m.index > last) out.push({ type: "text", value: text.slice(last, m.index) });
    out.push({ type: "element", tagName: "sup", properties: { dataCite: m[1] }, children: [{ type: "text", value: m[0] }] });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ type: "text", value: text.slice(last) });
  return out;
}

function walk(node: Node) {
  if (!node.children || (node.tagName && SKIP.has(node.tagName))) return;
  node.children = node.children.flatMap((child) => {
    if (child.type === "text" && child.value && CITE.test(child.value)) {
      CITE.lastIndex = 0;
      return split(child.value);
    }
    CITE.lastIndex = 0;
    walk(child);
    return [child];
  });
}

export function rehypeCitations() {
  return (tree: Node) => walk(tree);
}

/** The sources an answer may cite, and what a click on [n] does. */
export interface Cites {
  has: (n: number) => boolean;
  open: (n: number) => void;
}

export const CiteContext = createContext<Cites | null>(null);
