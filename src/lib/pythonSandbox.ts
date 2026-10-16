// Runs Python for "Run" under code in answers (Phase 11 item 85). One hidden frame, made on first
// use: the backend's /api/sandbox/python page inside <iframe sandbox="allow-scripts">, an opaque
// origin that cannot read this app or call its API. Code and files go in by postMessage; the
// result comes back the same way. A run that takes too long is stopped (its worker is ended).

export const PYTHON_SRC = "/api/sandbox/python";
export const RUN_SECONDS = 120;

export interface PythonFile {
  name: string;
  data: ArrayBuffer;
}

export interface PythonResult {
  stdout: string;
  stderr: string;
  /** PNG pictures (base64), from matplotlib figures */
  images: string[];
  error: string;
}

type Waiting = { resolve: (r: PythonResult) => void; onStatus?: (s: "loading" | "running") => void; timer: number };

let frame: HTMLIFrameElement | null = null;
let ready: Promise<void> | null = null;
let nextId = 1;
const waiting = new Map<number, Waiting>();

function onMessage(e: MessageEvent) {
  if (!frame || e.source !== frame.contentWindow || !e.data || typeof e.data !== "object") return;
  const { type, id } = e.data as { type: string; id: number | null };
  if (type === "status" && id !== null) {
    waiting.get(id)?.onStatus?.(e.data.status);
  } else if (type === "result") {
    // id null: the worker itself failed; every run waiting gets the error
    const ids = id === null ? [...waiting.keys()] : [id];
    for (const i of ids) finish(i, {
      stdout: String(e.data.stdout ?? ""),
      stderr: String(e.data.stderr ?? ""),
      images: Array.isArray(e.data.images) ? e.data.images.filter((x: unknown) => typeof x === "string") : [],
      error: String(e.data.error ?? ""),
    });
  }
}

function finish(id: number, result: PythonResult) {
  const w = waiting.get(id);
  if (!w) return;
  window.clearTimeout(w.timer);
  waiting.delete(id);
  w.resolve(result);
}

function ensureFrame(): Promise<void> {
  if (ready) return ready;
  ready = new Promise((resolve) => {
    const f = document.createElement("iframe");
    f.src = PYTHON_SRC;
    f.setAttribute("sandbox", "allow-scripts");
    f.setAttribute("aria-hidden", "true");
    f.tabIndex = -1;
    f.style.display = "none";
    const onReady = (e: MessageEvent) => {
      if (e.source === f.contentWindow && e.data?.type === "sandbox-ready") {
        window.removeEventListener("message", onReady);
        resolve();
      }
    };
    window.addEventListener("message", onReady);
    window.addEventListener("message", onMessage);
    frame = f;
    document.body.appendChild(f);
  });
  return ready;
}

export async function runPython(
  code: string,
  files: PythonFile[] = [],
  onStatus?: (s: "loading" | "running") => void,
  seconds = RUN_SECONDS,
): Promise<PythonResult> {
  await ensureFrame();
  const id = nextId++;
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => {
      frame?.contentWindow?.postMessage({ type: "stop" }, "*");
      finish(id, { stdout: "", stderr: "", images: [], error: `TIMEOUT ${seconds}` });
    }, seconds * 1000);
    waiting.set(id, { resolve, onStatus, timer });
    // the frame's origin is opaque, so "*" is the only target that reaches it
    frame?.contentWindow?.postMessage({ type: "run", id, code, files }, "*");
  });
}

/** For tests: forget the frame. */
export function resetPythonSandbox() {
  frame?.remove();
  frame = null;
  ready = null;
  waiting.clear();
  window.removeEventListener("message", onMessage);
}
