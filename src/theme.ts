import type { Theme } from "./api/settings";

const media = () => window.matchMedia?.("(prefers-color-scheme: dark)");

// Applies the theme and, for "system", follows OS changes. Returns a cleanup function.
export function applyTheme(theme: Theme): () => void {
  const root = document.documentElement;
  const update = () => {
    const dark = theme === "dark" || (theme === "system" && !!media()?.matches);
    root.classList.toggle("dark", dark);
    root.style.colorScheme = dark ? "dark" : "light";
  };
  update();
  const mq = media();
  if (theme !== "system" || !mq) return () => {};
  mq.addEventListener("change", update);
  return () => mq.removeEventListener("change", update);
}
