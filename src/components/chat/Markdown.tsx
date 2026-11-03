// Renders model output as Markdown. Raw HTML in the text is never rendered (react-markdown
// ignores it without rehype-raw), unsafe link schemes are dropped by its default urlTransform,
// and images are shown as links so no remote request is made without the user clicking (a note's
// own pictures, kept on this PC, are shown: `pictures`).
// Math: KaTeX builds the formula itself; \href and other trusted commands
// stay off (trust: false), and a formula that does not parse is shown as its source.
import hljs from "highlight.js/lib/common";
import "highlight.js/styles/github-dark.css";
import "katex/dist/katex.min.css";
import { memo, type ReactNode, useContext, useState } from "react";
import { useTranslation } from "react-i18next";
import ReactMarkdown, { type Components, type Options } from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { CiteContext, rehypeCitations } from "@/lib/citations";
import { codeLanguage } from "@/lib/codeColors";
import { prepareMath } from "@/lib/mathText";
import { CopyButton } from "./CopyButton";
import { Diagram } from "./Diagram";
import { CanvasButton } from "./CanvasPanel";
import { canPreview, PreviewPanel, previewDocument } from "./PreviewPanel";
import { PythonRun } from "./PythonRun";
import { VsCodeText } from "./VsCodeText";
import { Button } from "@/components/ui/button";

function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  return "";
}

function CodeBlock({ language, code, vscode = false }: { language: string | null; code: string; vscode?: boolean }) {
  const { t } = useTranslation();
  const [preview, setPreview] = useState(false);
  // highlight.js escapes the code it returns, so its HTML output is safe to insert.
  const html =
    !vscode && language && hljs.getLanguage(language)
      ? hljs.highlight(code, { language, ignoreIllegals: true }).value
      : null;
  const previewable = canPreview(language, code);
  return (
    <div className="relative my-2">
      <div data-export-skip className="absolute top-1.5 right-1.5 flex gap-1">
        {previewable && (
          <Button size="sm" variant="default" className="py-0 text-[11px]" onClick={() => setPreview(true)}>
            {t("chat.preview")}
          </Button>
        )}
        <CanvasButton text={code} language={language ?? ""} title={language ? `${language} code` : "code"} />
        <CopyButton text={code} variant="code" className="px-2 py-0 text-[11px]" />
      </div>
      {preview && <PreviewPanel html={previewDocument(language ?? "", code)} onClose={() => setPreview(false)} />}
      <pre
        className={`overflow-auto rounded-md bg-code px-3 py-2.5 font-mono text-[12.5px] leading-normal text-code-ink ${previewable ? "pr-52" : "pr-36"}`}
      >
        {vscode ? (
          <code>
            <VsCodeText code={code} language={language} />
          </code>
        ) : html ? (
          <code className="hljs bg-transparent p-0" dangerouslySetInnerHTML={{ __html: html }} />
        ) : (
          <code>{code}</code>
        )}
      </pre>
      {(language === "python" || language === "py") && <PythonRun code={code} />}
    </div>
  );
}

/** [n] in the text: a button to that source when the answer has it. */
function Cite({ n, children }: { n: number; children: ReactNode }) {
  const { t } = useTranslation();
  const cites = useContext(CiteContext);
  if (!cites?.has(n)) return <>{children}</>;
  return (
    <button
      type="button"
      className="mx-px rounded px-0.5 align-super text-[0.75em] font-semibold text-acc hover:bg-acc-soft focus-visible:outline-2 focus-visible:outline-acc"
      aria-label={t("chat.citation", { n })}
      onClick={() => cites.open(n)}
    >
      [{n}]
    </button>
  );
}

/** Inline code, or a code block (like VS Code; for `vscode` also when its language is unknown: plain). */
function codeRenderer(vscode: boolean): Components["code"] {
  return function CodeRender({ className, children }) {
    const match = /language-([\w+#-]+)/.exec(className ?? "");
    const code = textOf(children).replace(/\n$/, "");
    const isBlock = !!match || code.includes("\n");
    if (!isBlock) return <code className="rounded bg-acc-soft px-1 font-mono text-[0.92em]">{children}</code>;
    const language = match?.[1] ?? null;
    if (language === "mermaid") return <Diagram code={code} codeBlock={<CodeBlock language={null} code={code} />} />;
    // the languages VS Code's grammars are bundled for are coloured like VS Code; others by highlight.js
    return <CodeBlock language={language} code={code} vscode={vscode || codeLanguage(language) !== null} />;
  };
}

/** A picture's address as a link: nothing is loaded until it is clicked. */
function PictureLink({ src, alt }: { src?: unknown; alt?: string }) {
  return typeof src === "string" && src ? (
    <a href={src} target="_blank" rel="noopener noreferrer" className="text-acc underline">
      {alt || src}
    </a>
  ) : null;
}

const components: Components = {
  sup: ({ children, ...props }) => {
    const n = Number((props as Record<string, unknown>)["data-cite"]);
    return n ? <Cite n={n}>{children}</Cite> : <sup>{children}</sup>;
  },
  pre: ({ children }) => <>{children}</>,
  code: codeRenderer(false),
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-acc underline">
      {children}
    </a>
  ),
  img: ({ src, alt }) => <PictureLink src={src} alt={alt} />,
  table: ({ children }) => (
    // rounded frame, shaded header, lines between rows only (wide tables scroll inside the frame)
    <div className="my-3 overflow-auto rounded-lg border border-line">
      <table className="w-full border-collapse text-[13px] [&_td]:border-t [&_td]:border-line [&_td]:px-3 [&_td]:py-2 [&_td]:align-top [&_th]:bg-panel [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:font-semibold [&_th]:align-bottom">
        {children}
      </table>
    </div>
  ),
};

const OWN_PICTURES = "/api/note-files/"; // pictures put in a note, served by this app
const SIZES = new Set(["25%", "50%", "75%", "100%"]);

// a note shows its own pictures; their title ("50%") is the width
const noteComponents: Components = {
  ...components,
  code: codeRenderer(true), // a note's code like VS Code (as while writing it)
  // a to-do's box can be ticked (the note page changes its text)
  input: ({ type, checked }) =>
    type === "checkbox" ? <input type="checkbox" checked={!!checked} readOnly className="cursor-pointer accent-acc" /> : null,
  img: ({ src, alt, title }) =>
    typeof src === "string" && src.startsWith(OWN_PICTURES) ? (
      <img
        src={src}
        alt={alt ?? ""}
        draggable={false}
        style={{ width: title && SIZES.has(title) ? title : undefined }}
        className="my-2 block max-w-full rounded-lg"
      />
    ) : (
      <PictureLink src={src} alt={alt} />
    ),
};

const REMARK: Options["remarkPlugins"] = [remarkGfm, remarkMath];
const REHYPE: Options["rehypePlugins"] = [
  rehypeCitations,[rehypeKatex, { throwOnError: false, trust: false, strict: "ignore", errorColor: "var(--rec)" }]];

export const Markdown = memo(function Markdown({ text, pictures = false }: { text: string; pictures?: boolean }) {
  return (
    <div className="prose-chat wrap-anywhere">
      <ReactMarkdown remarkPlugins={REMARK} rehypePlugins={REHYPE} components={pictures ? noteComponents : components}>
        {prepareMath(text)}
      </ReactMarkdown>
    </div>
  );
});
