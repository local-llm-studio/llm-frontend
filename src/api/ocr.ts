import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";

/** Reading scanned documents (Phase 14 item 114): Tesseract and its Lao, Thai and English files. */
export interface OcrStatus {
  tesseract: string | null;
  languages: string[];
  needed: string[];
  pdf: boolean;
  ready: boolean;
  setup: { state: "idle" | "languages" | "installer" | "error"; error: string | null };
  installer_mb: number;
  languages_mb: number;
}

export function useOcr() {
  return useQuery({
    queryKey: ["ocr"],
    queryFn: () => api<OcrStatus>("/api/ocr"),
    // while a download runs, and while the installer may be open (Tesseract appears when it is done)
    refetchInterval: (q) => {
      const s = q.state.data;
      if (!s) return false;
      if (s.setup.state === "languages" || s.setup.state === "installer") return 1000;
      return s.tesseract ? false : 5000;
    },
  });
}

export function useOcrSetup() {
  const qc = useQueryClient();
  const done = (d: OcrStatus) => qc.setQueryData(["ocr"], d);
  return {
    languages: useMutation({ mutationFn: () => api<OcrStatus>("/api/ocr/languages", { method: "POST" }), onSuccess: done }),
    install: useMutation({ mutationFn: () => api<OcrStatus>("/api/ocr/install", { method: "POST" }), onSuccess: done }),
  };
}
