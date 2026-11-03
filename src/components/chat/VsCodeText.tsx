// Code coloured like VS Code (see lib/codeColors): each token a span with its colour, the text
// itself as React text (never HTML). Plain until the language has loaded, or when it is unknown.
import { Fragment } from "react";
import { useCodeTokens } from "@/lib/codeColors";

const ITALIC = 1; // Shiki's font style flags
const BOLD = 2;

export function VsCodeText({ code, language }: { code: string; language: string | null | undefined }) {
  const lines = useCodeTokens(code, language);
  if (!lines) return <>{code}</>;
  return (
    <>
      {lines.map((line, i) => (
        <Fragment key={i}>
          {i > 0 && "\n"}
          {line.map((tok, j) => (
            <span
              key={j}
              style={{
                color: tok.color,
                fontStyle: tok.fontStyle && tok.fontStyle & ITALIC ? "italic" : undefined,
                fontWeight: tok.fontStyle && tok.fontStyle & BOLD ? "bold" : undefined,
              }}
            >
              {tok.content}
            </span>
          ))}
        </Fragment>
      ))}
    </>
  );
}
