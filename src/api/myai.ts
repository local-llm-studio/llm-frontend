import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { ApiError, api } from "./client";
import type { ChatDetail, ChatParams } from "./types";

/** How the model is made: from zero, from a downloaded model, or taught by another AI. */
export type AIMethod = "scratch" | "finetune" | "distill";
export type AIStatus = "draft" | "ready" | "archived";
export type BaseProvider = "huggingface" | "ollama" | "lmstudio";
/** a teacher must run here: an installed model, or one of the user's AIs */
export type TeacherProvider = "ollama" | "lmstudio" | "myai";

export interface AIDraft {
  name: string;
  icon: string; // an emoji; "" = the name's first letter
  method: AIMethod;
  base_provider: BaseProvider | null;
  base_model: string | null;
  teacher_provider: TeacherProvider | null;
  teacher_model: string | null;
  system_prompt: string;
  params: ChatParams;
  use_knowledge: boolean;
  use_memory: boolean;
  /** Its chats get the most similar reviewed examples of its data */
  example_bank?: boolean;
  agent_mode: boolean;
  pivot_lang: "" | "en" | "th";
  license_note: string;
  /** Its evaluation set: never trained on, used to compare versions. */
  eval_set_id: string | null;
}

export interface MyAI extends AIDraft {
  id: string;
  slug: string;
  status: AIStatus;
  folder: string;
  version: number;
  trained: boolean;
  /** Why a chat cannot use it now (an error code), or null. */
  unusable_reason: string | null;
  /** the quick test of the version chats use, when it was tested */
  quick_test?: { good: number; total: number; repeating: number; lao: number; at: string; grade?: number | null } | null;
  versions?: {
    id: string;
    version: number;
    kind: string;
    notes: string;
    sha256: string | null;
    created_at: string;
    deploy_provider: "lmstudio" | "ollama" | null;
    deploy_model: string | null;
  }[];
  created_at: string;
  updated_at: string;
}

export const BLANK_AI: AIDraft = {
  name: "",
  icon: "",
  method: "finetune",
  base_provider: "huggingface",
  base_model: "unsloth/Qwen2.5-0.5B-Instruct", // the measured default (BaseModelPicker.DEFAULT_BASE)
  teacher_provider: null,
  teacher_model: null,
  system_prompt: "",
  params: {},
  use_knowledge: false,
  use_memory: true,
  example_bank: true,
  agent_mode: false,
  pivot_lang: "",
  license_note: "",
  eval_set_id: null,
};

const KEY = ["myai"];

export function useMyAIs() {
  return useQuery({ queryKey: KEY, queryFn: () => api<{ root: string; items: MyAI[] }>("/api/myai") });
}

function useInvalidate() {
  const qc = useQueryClient();
  return () => void qc.invalidateQueries({ queryKey: KEY });
}

export function useSaveAI() {
  const done = useInvalidate();
  return useMutation({
    mutationFn: ({ id, draft }: { id?: string; draft: AIDraft }) =>
      api<MyAI>(id ? `/api/myai/${id}` : "/api/myai", { method: id ? "PUT" : "POST", body: JSON.stringify(draft) }),
    onSuccess: done,
  });
}

export function useDuplicateAI() {
  const done = useInvalidate();
  return useMutation({ mutationFn: (id: string) => api<MyAI>(`/api/myai/${id}/duplicate`, { method: "POST" }), onSuccess: done });
}

export function useSetAIStatus() {
  const done = useInvalidate();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: AIStatus }) =>
      api<MyAI>(`/api/myai/${id}/status`, { method: "POST", body: JSON.stringify({ status }) }),
    onSuccess: done,
  });
}

export const deletePreview = (id: string) =>
  api<{ folder: string; exists: boolean; files: number; bytes: number; chats: number }>(`/api/myai/${id}/delete-preview`);

export function useDeleteAI() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, deleteFiles }: { id: string; deleteFiles: boolean }) =>
      api<{ deleted: string; files_deleted: boolean }>(`/api/myai/${id}?delete_files=${deleteFiles}`, { method: "DELETE" }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: KEY });
      void qc.invalidateQueries({ queryKey: ["chat"] });
    },
  });
}

export function useImportAIs() {
  const done = useInvalidate();
  return useMutation({
    mutationFn: (text: string) => api<{ imported: number; skipped: number }>("/api/myai/import", { method: "POST", body: text }),
    onSuccess: done,
  });
}

/** A new chat that uses this AI. */
export function useChatWithAI() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (aiId: string) => {
      const chat = await api<ChatDetail>("/api/chats", { method: "POST" });
      return api<ChatDetail>(`/api/chats/${chat.id}`, { method: "PATCH", body: JSON.stringify({ ai_id: aiId }) });
    },
    onSuccess: (chat) => {
      qc.setQueryData(["chat", chat.id], chat);
      void qc.invalidateQueries({ queryKey: ["chats"] });
    },
  });
}

/** A training run that training/export.py wrote to the AI's folder (versions/<run>/version.json). */
export interface AIExport {
  run: string;
  file: string | null;
  bytes: number | null;
  base_model: string | null;
  measured: { seconds?: number; vram_peak_bytes?: number; steps?: number } | null;
  ollama_model: string | null;
  quantization: string | null;
  /** a smaller copy made from this run's file */
  from_run: string | null;
  registered: boolean;
  /** the very same model file as this registered run (same base, data, settings and seed) */
  duplicate_of: string | null;
}

export function useExports(id: string) {
  return useQuery({ queryKey: [...KEY, id, "exports"], queryFn: () => api<AIExport[]>(`/api/myai/${id}/exports`) });
}

/** Checks the file's SHA-256 and that Ollama has the model, then it is a trained version. */
export type Quant = "q4_k_m" | "q5_k_m" | "q8_0";

export interface QuantizeStatus {
  state: "idle" | "running" | "done" | "failed";
  ai_id?: string;
  run?: string;
  quant?: Quant;
  new_run?: string;
  registered?: boolean;
  warning?: string;
  error?: { code: string; params: Record<string, unknown> };
}

/** A smaller copy of a run's model file (llama-quantize); refreshes the AI when it is made. */
export function useQuantize(id: string) {
  const qc = useQueryClient();
  const done = useInvalidate();
  const status = useQuery({
    queryKey: ["quantize-status"],
    queryFn: () => api<QuantizeStatus>("/api/quantize/status"),
    refetchInterval: (q) => (q.state.data?.state === "running" ? 2000 : false),
  });
  const state = status.data?.state;
  const previous = useRef(state);
  useEffect(() => {
    if (previous.current === "running" && state !== "running") done();
    previous.current = state;
  }, [state, done]);
  const start = useMutation({
    mutationFn: ({ run, quant }: { run: string; quant: Quant }) =>
      api<QuantizeStatus>(`/api/myai/${id}/runs/${encodeURIComponent(run)}/quantize`, { method: "POST", body: JSON.stringify({ quant }) }),
    onSuccess: (d) => qc.setQueryData(["quantize-status"], d),
  });
  return { status: status.data, start };
}

export function useRegisterExport(id: string) {
  const done = useInvalidate();
  return useMutation({
    mutationFn: (run: string) => api<MyAI>(`/api/myai/${id}/register`, { method: "POST", body: JSON.stringify({ run }) }),
    onSuccess: done,
  });
}

// --- Training data ------------------------------------------------------------------------

export interface DatasetSummary {
  /** weight: how many times the file's rows are trained on (1-3) */
  files: { name: string; records: number; bytes: number; weight?: number }[];
  records: number;
  card: { counts?: Record<string, number>; problems?: Record<string, number> } | null;
  /** the locked split's validation and test questions (null: each run splits the data again) */
  locked?: { val: number; test: number } | null;
}

export function useDataset(id: string) {
  return useQuery({ queryKey: [...KEY, id, "dataset"], queryFn: () => api<DatasetSummary>(`/api/myai/${id}/dataset`) });
}

function useDatasetMutation<T>(id: string, fn: (arg: T) => Promise<DatasetSummary>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (d) => {
      qc.setQueryData([...KEY, id, "dataset"], d);
      void qc.invalidateQueries({ queryKey: [...KEY, id, "view"] });
      void qc.invalidateQueries({ queryKey: [...KEY, id, "health"] });
    },
  });
}

// --- Data viewer (read only) --------------------------------------------------------------

/** "train" / "val" / "test" are the last split; sources are the files the app collects. */
export interface DatasetFileInfo {
  name: string;
  kind: "split" | "source";
  bytes: number;
}

export interface DatasetRow {
  line: number;
  messages: { role: string; content: string }[];
  /** the raw line, when it is not a conversation */
  raw: string | null;
  meta: Record<string, unknown> | null;
  /** why prepare would leave it out (an error-like code), or null */
  problem: string | null;
  duplicate_of: number | null;
  truncated: boolean;
}

export interface DatasetPage {
  file: string;
  total: number;
  matches: number;
  offset: number;
  limit: number;
  problems: Record<string, number>;
  rows: DatasetRow[];
}

export const VIEW_PAGE = 10;

export function useDatasetFiles(id: string, enabled: boolean) {
  return useQuery({
    queryKey: [...KEY, id, "view", "files"],
    queryFn: () => api<{ files: DatasetFileInfo[] }>(`/api/myai/${id}/dataset/view`),
    enabled,
  });
}

/** The language of a row's last answer, for the data viewer's filter ("" = any). */
export type AnswerLang = "" | "lo" | "th" | "en" | "other";

export function useDatasetRows(id: string, file: string | null, q: string, offset: number, problems: boolean, lang: AnswerLang = "") {
  return useQuery({
    queryKey: [...KEY, id, "view", file, q, offset, problems, lang],
    queryFn: () => {
      const params = new URLSearchParams({ q, offset: String(offset), limit: String(VIEW_PAGE) });
      if (problems) params.set("problems", "true");
      if (lang) params.set("lang", lang);
      return api<DatasetPage>(`/api/myai/${id}/dataset/view/${encodeURIComponent(file ?? "")}?${params}`);
    },
    enabled: !!file,
    placeholderData: (prev) => prev,
  });
}

type Msg = { role: string; content: string };

/** One conversation of a source file, corrected (messages) or deleted (no messages) in the viewer;
 * `original` is the row as shown, so a file changed meanwhile is not edited in the wrong place. */
export const useChangeRow = (id: string, file: string) =>
  useDatasetMutation(id, ({ line, original, messages }: { line: number; original: Msg[]; messages?: Msg[] }) => {
    const url = `/api/myai/${id}/dataset/view/${encodeURIComponent(file)}/${line}`;
    return messages
      ? api<DatasetSummary>(url, { method: "PUT", body: JSON.stringify({ original, messages }) })
      : api<DatasetSummary>(`${url}/delete`, { method: "POST", body: JSON.stringify({ original }) });
  });

export const useImportReview = (id: string) =>
  useDatasetMutation(id, (sources: ("corrections" | "thumbs_up")[]) =>
    api<DatasetSummary>(`/api/myai/${id}/dataset/from-review`, { method: "POST", body: JSON.stringify({ sources }) }),
  );

export const useSetWeight = (id: string) =>
  useDatasetMutation(id, (body: { file: string; times: number }) =>
    api<DatasetSummary>(`/api/myai/${id}/dataset/weights`, { method: "PUT", body: JSON.stringify(body) }),
  );

export const useUnlockSplit = (id: string) =>
  useDatasetMutation(id, () => api<DatasetSummary>(`/api/myai/${id}/dataset/lock`, { method: "DELETE" }));

export const useRemoveDatasetFile = (id: string) =>
  useDatasetMutation(id, (name: string) =>
    api<DatasetSummary>(`/api/myai/${id}/dataset/files/${encodeURIComponent(name)}`, { method: "DELETE" }),
  );

/** One conversation (question + chosen answer) into an AI's training data, e.g. from Compare. */
export function useAddRecord() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      ...body
    }: {
      id: string;
      messages: { role: string; content: string }[];
      source_kind: "human" | "compare" | "teacher";
      source_model?: string | null;
      file?: "collected.jsonl" | "manual.jsonl";
    }) => api<DatasetSummary>(`/api/myai/${id}/dataset/records`, { method: "POST", body: JSON.stringify(body) }),
    onSuccess: (d, v) => {
      qc.setQueryData([...KEY, v.id, "dataset"], d);
      void qc.invalidateQueries({ queryKey: [...KEY, v.id, "view"] });
    },
  });
}

// --- Data typed in by hand or imported from a file -----------------------------------------

export type DataProblem = "empty" | "invalid" | "duplicate_file" | "duplicate_data" | "long";

/** The checks before saving: rows (1-based) left out or too long, and the answers' languages. */
export interface DataCheck {
  total: number;
  ok: number;
  counts: Record<DataProblem, number>;
  languages: { lo: number; th: number; en: number; other: number };
  problems: { row: number; problem: DataProblem; of?: number }[];
  /** the training length (tokens) long rows were judged against: the AI's last run's */
  max_seq_length?: number;
}

export interface ColumnMap {
  question: number;
  answer: number;
  system: number;
}

export interface ImportResult {
  kind: "table" | "messages";
  columns?: string[];
  sample: string[][] | { role: string; content: string }[][];
  guess?: Partial<ColumnMap>;
  total: number;
  report?: DataCheck;
  saved?: number;
  file?: string;
  summary?: DatasetSummary;
}

export const useCheckRecord = (id: string) =>
  useMutation({
    mutationFn: (body: { messages: { role: string; content: string }[]; max_seq_length?: number }) =>
      api<DataCheck>(`/api/myai/${id}/dataset/check`, { method: "POST", body: JSON.stringify(body) }),
  });

/** A file read (no columns), checked (with columns) or saved (save). The file is sent each time. */
export function useImportFile(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ file, columns, header, save }: { file: File; columns?: ColumnMap; header: boolean; save?: boolean }) => {
      const params = new URLSearchParams({ filename: file.name, header: String(header) });
      if (columns) for (const [k, v] of Object.entries(columns)) params.set(k, String(v));
      if (save) params.set("save", "true");
      return api<ImportResult>(`/api/myai/${id}/dataset/import?${params}`, {
        method: "POST",
        body: file,
        headers: { "Content-Type": "application/octet-stream" },
      });
    },
    onSuccess: (r) => {
      if (!r.summary) return;
      qc.setQueryData([...KEY, id, "dataset"], r.summary);
      void qc.invalidateQueries({ queryKey: [...KEY, id, "view"] });
      void qc.invalidateQueries({ queryKey: [...KEY, id, "health"] });
    },
  });
}

// --- Training jobs ------------------------------------------------------------------------

/** Why a run stopped by itself, the value that tripped it and the step. */
export interface AutoStop {
  reason: "nan_loss" | "grad_spike" | "gpu_hot" | "vram_full";
  value: number | null;
  step: number | null;
}

/** One reported training point: training loss at a logging step, or validation loss at an evaluation. */
export interface LossPoint {
  step: number;
  loss?: number;
  eval_loss?: number;
  /** with a training loss: the trainer's learning rate, gradient norm and epoch at that step */
  learning_rate?: number;
  grad_norm?: number;
  epoch?: number;
  /** with a training loss: seconds since the start, and the graphics card at that moment (when read) */
  t?: number;
  vram_used?: number;
  /** the computer's memory in use and the free space on the drive of the AI's folder (bytes) */
  ram_used?: number;
  /** tokens trained on so far (not padding), when the trainer counts them */
  tokens?: number;
  disk_free?: number;
  gpu_util?: number;
  gpu_temp?: number;
}

export interface TrainJob {
  ai_id: string;
  ai_name: string;
  run: string;
  stage: "doctor" | "prepare" | "train" | "export" | "register";
  status: "running" | "stopping" | "finished" | "failed" | "stopped";
  step: number | null;
  max_steps: number | null;
  loss: number | null;
  eval_loss: number | null;
  vram_peak_bytes: number | null;
  elapsed: number | null;
  /** passes over the training data so far */
  epoch?: number | null;
  /** steps saved as checkpoints; the best one by validation loss, if measured */
  checkpoints?: number[];
  best_step?: number | null;
  registered: boolean;
  warning: string | null;
  warning_params?: Record<string, unknown>;
  error: { code: string; params: Record<string, unknown> } | null;
  log: string[];
  history?: LossPoint[];
  /** the validation loss stopped improving and the run ended early */
  early_stopped?: boolean;
  /** stopped by its watchdog (a broken loss, a gradient spike, a hot or full graphics card) */
  /** base models still to train after this run (a comparison of base models) */
  queued?: string[];
  /** asked to end at its next checkpoint */
  stop_at_checkpoint?: boolean;
  auto_stop?: AutoStop | null;
}

export interface TrainingStatus {
  job: TrainJob | null;
  python: string;
  python_found: boolean;
  llama_cpp: boolean;
  /** below this final training loss a run has most likely learned its data by heart */
  memorized_loss?: number;
}

/** Polled every 2 s while a job runs (the status bar chip and the Train panel). */
export function useTraining() {
  return useQuery({
    queryKey: ["training"],
    queryFn: () => api<TrainingStatus>("/api/training"),
    refetchInterval: (q) => (q.state.data?.job && ["running", "stopping"].includes(q.state.data.job.status) ? 2000 : 15_000),
  });
}

export interface TrainBody {
  base_model: string;
  max_steps: number;
  epochs: number;
  max_seq_length: number;
  lora_r: number;
  unload_models: boolean;
  resume_run?: string | null;
  /** start from this finished run's adapter and train it further (same base model) */
  from_run?: string | null;
  /** with from_run: start from this saved checkpoint of it instead of its final adapter */
  from_step?: number | null;
  /** the risks shown before training were read and accepted ("start anyway") */
  confirm_risks?: boolean;
  /** "dpo" learns from the Review page's corrected answers (which answer is better) */
  method?: "sft" | "dpo";
  beta?: number;
  learning_rate?: number;
  /** The GGUF quantization of the exported model */
  quant?: "q4_k_m" | "q5_k_m" | "q8_0" | "f16";
  /** Share of general "replay" answers added to the train split (SFT only) */
  general_mix?: 0 | 0.1 | 0.2;
  /** stop when the validation loss stops improving (3 evaluations in a row); on unless false */
  early_stop?: boolean;
  /** SFT: ask a few questions at every checkpoint (slower); their answers show how it learns */
  samples?: boolean;
  /** SFT: keep the same validation and test questions as the data grows (the first run's split) */
  lock_split?: boolean;
}

/** A risk of a run, checked before it starts; the thresholds are heuristics (settings). */
export interface TrainRisk {
  code: "FEW_RECORDS" | "MANY_PASSES" | "NO_VALIDATION" | "THINKING_BASE" | "FROM_MEMORIZED" | "LOW_DISK" | "ON_BATTERY" | "GPU_IN_USE" | "TOO_BIG_FOR_GPU";
  level: "warn" | "high";
  params: Record<string, string | number>;
}

export interface TrainCheck {
  records?: number;
  train?: number;
  val?: number;
  test?: number;
  steps?: number;
  /** how many times each training conversation is seen */
  passes?: number | null;
  risks: TrainRisk[];
  /** Settings that usually suit this data on this card (heuristics) */
  suggested?: {
    epochs: number;
    max_seq_length: number;
    lora_r: number;
    learning_rate: number;
    basis: { records: number; p95_chars: number | null; vram_gb: number | null };
  };
}

/** What a run would do to the data, and its risks, for the form as it is now. */
export function useTrainCheck(id: string, body: TrainBody) {
  return useQuery({
    queryKey: [...KEY, id, "train-check", body],
    queryFn: () => api<TrainCheck>(`/api/myai/${id}/train/check`, { method: "POST", body: JSON.stringify(body) }),
    enabled: !!body.base_model,
  });
}

export function useStartTraining(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: TrainBody) => api<TrainJob>(`/api/myai/${id}/train`, { method: "POST", body: JSON.stringify(body) }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["training"] }),
  });
}

/** Export (GGUF) and register a finished run again, without training: its export had failed. */
export function useExportAgain(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (run: string) => api<TrainJob>(`/api/myai/${id}/runs/${encodeURIComponent(run)}/export`, { method: "POST" }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["training"] }),
  });
}

/** The same data and settings on the form's base model and other ones, one run after another. */
export function useStartCompare(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { train: TrainBody; others: string[] }) =>
      api<TrainJob>(`/api/myai/${id}/train/compare`, { method: "POST", body: JSON.stringify(body) }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["training"] }),
  });
}

export type SweepSetting = "epochs" | "learning_rate" | "lora_r";

/** One setting tried at other values on the same data and base model, one run after another. */
export function useStartSweep(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { train: TrainBody; setting: SweepSetting; values: number[] }) =>
      api<TrainJob>(`/api/myai/${id}/train/sweep`, { method: "POST", body: JSON.stringify(body) }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["training"] }),
  });
}

/** A run set to start later (one at a time); after its time: started, missed or failed. */
export interface TrainSchedule {
  ai_id: string;
  ai_name: string;
  at: string;
  status: "waiting" | "started" | "missed" | "failed";
  run?: string;
  error?: { code: string; params: Record<string, unknown> };
}

export function useTrainSchedule() {
  return useQuery({
    queryKey: ["training", "schedule"],
    queryFn: () => api<{ schedule: TrainSchedule | null }>("/api/training/schedule"),
    refetchInterval: 30_000,
  });
}

export function useScheduleTraining(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { train: TrainBody; at: string }) =>
      api<{ schedule: TrainSchedule }>(`/api/myai/${id}/train/schedule`, { method: "PUT", body: JSON.stringify(body) }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["training", "schedule"] }),
  });
}

export function useCancelSchedule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<{ schedule: null }>("/api/training/schedule", { method: "DELETE" }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["training", "schedule"] }),
  });
}

export function useStopTraining() {
  const qc = useQueryClient();
  return useMutation({
    // now (saved at once), or at the run's next checkpoint
    mutationFn: (atCheckpoint: boolean = false) =>
      api<{ job: TrainJob | null }>(`/api/training/stop${atCheckpoint ? "?at_checkpoint=true" : ""}`, { method: "POST" }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["training"] }),
  });
}

export interface DoctorReport {
  ready: boolean;
  issues: { level: "fail" | "warn"; code: string; library?: string }[];
  torch_gpu: { name?: string; cuda_available?: boolean } | null;
  nvidia_smi: { name: string; vram_total_bytes: number; driver: string; capability: number[] | null } | null;
  disk_free_bytes: number | null;
}

export const trainingDoctor = () => api<DoctorReport>("/api/training/doctor", { method: "POST" });

export interface TrainRun {
  run: string;
  status: "finished" | "stopped" | "failed" | "interrupted" | "empty";
  base_model: string | null;
  checkpoints: number;
  measured: { seconds?: number; vram_peak_bytes?: number } | null;
  metrics: { train_loss?: number; eval_loss?: number };
  exported: boolean;
  /** a LoRA adapter was saved: a new run can start from it */
  adapter?: boolean;
  /** the run this one started from, if any */
  from_run?: string | null;
  error: { code: string } | null;
  /** its final training loss is near zero: it most likely learned its data by heart */
  memorized?: boolean;
  /** its trained version was in a finished run of the AI's evaluation set (null: not registered) */
  evaluated?: boolean | null;
  /** the validation loss stopped improving and the run ended before its planned end */
  early_stopped?: boolean;
  /** stopped by its watchdog (a broken loss, a gradient spike, a hot or full graphics card) */
  auto_stop?: AutoStop | null;
  /** The checkpoint the adapter came from (lowest validation loss) */
  best?: { step: number; eval_loss: number | null } | null;
  method?: "sft" | "dpo";
  /** the settings compared between runs (experiment log) */
  config?: Record<string, string | number | null>;
  data?: { train?: number; val?: number; test?: number } | null;
  note?: string;
  finished_at?: string | null;
  /** SHA-256 and rows of each data file the run used */
  snapshot?: Record<string, { sha256: string; rows: number }> | null;
  /** test questions almost the same as a training question (they flatter the test) */
  near_duplicates?: { checked: boolean; count: number; examples: { test: string; train: string }[] } | null;
  /** Lao spellings put in one form when the data was prepared, and how many spots */
  lao_normalized?: { on: boolean; changes: number } | null;
  /** runs started together on several base models share this */
  compare_group?: string | null;
  /** the last quick test: answers without a problem, answers that looped, answers in Lao, and the
   * teacher's average score (1–5) when it was graded */
  quick_test?: {
    good: number;
    total: number;
    repeating: number;
    lao: number;
    at: string;
    grade?: number | null;
    /** kept questions now in the training split (they no longer test unseen questions) */
    trained_on?: number | null;
    /** against the run before it that was asked the same questions */
    change?: { vs: string; good: number; lao: number; grade?: number };
  } | null;
  /** what to try in the next run, read from this finished run (losses, data, quick test) */
  advice?: RunTip[];
}

export interface RunTip {
  code: "memorized" | "eval_rose" | "gap" | "underfit" | "few_data" | "not_lao" | "repeating" | "weak" | "looks_good" | "quick_test";
  params: Record<string, number>;
}

/** A quick test that found problems: answers wrong, looping or mostly not in Lao. */
export const quickTestPoor = (q: { good: number; total: number; lao: number } | null | undefined) =>
  !!q && (q.good < q.total || q.lao * 2 < q.total);

/** Five questions to a trained run's model right after training, each answer checked. */
export interface QuickTest {
  run: string;
  target: { provider: string; model: string };
  answers: {
    question: string;
    answer: string;
    seconds: number;
    language: string | null;
    problems: ("error" | "empty" | "repeating" | "wrong_language" | "mixed")[];
    error: string | null;
    /** the data's own answer (held-out questions), and the teacher's score of this answer, 1–5 */
    reference?: string;
    grade?: number;
  }[];
  /** the teacher's average score (1–5) of the answers that have a reference */
  grade?: number | null;
  graded_by?: string;
  good: number;
  repeating: number;
  lao: number;
}

/** A bigger model (the teacher) scores a run's quick test answers against the data's answers. */
export function useGradeQuickTest(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ run, provider, model }: { run: string; provider: string; model: string }) =>
      api<QuickTest>(`/api/myai/${id}/runs/${encodeURIComponent(run)}/grade`, { method: "POST", body: JSON.stringify({ provider, model }) }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: [...KEY, id, "runs"] }),
  });
}

export function useQuickTest(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (run: string) => api<QuickTest>(`/api/myai/${id}/runs/${encodeURIComponent(run)}/quick-test`, { method: "POST" }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: [...KEY, id, "runs"] }),
  });
}

/** Experiment log: the user's note on a run. */
export function useSaveRunNote(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ run, note }: { run: string; note: string }) =>
      api(`/api/myai/${id}/runs/${run}/note`, { method: "PUT", body: JSON.stringify({ note }) }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: [...KEY, id, "runs"] }),
  });
}

/** How many preference pairs (DPO) the Review page gives this AI. */
export function useDpoPairs(id: string, enabled: boolean) {
  return useQuery({
    queryKey: [...KEY, id, "dpo"],
    queryFn: () => api<{ pairs: number; min_for_validation: number }>(`/api/myai/${id}/dpo`),
    enabled,
  });
}

export interface ForgettingReport {
  status: string;
  targets: { provider: string; model: string }[];
  table: Record<string, Record<string, number>>;
  drops: { tag: string; before: number; after: number }[];
  warn_points: number;
  items: number;
}

/** Forgetting check: the general set on a trained version and on what it is compared with. */
export function useForgettingCheck(id: string) {
  return useMutation({
    mutationFn: ({ run, provider, model }: { run: string; provider: string; model: string }) =>
      api<{ eval_run_id: string; set_id: string }>(`/api/myai/${id}/runs/${run}/forgetting`, {
        method: "POST",
        body: JSON.stringify({ provider, model }),
      }),
  });
}

export function useForgettingReport(evalRunId: string | null) {
  return useQuery({
    queryKey: ["forgetting", evalRunId],
    queryFn: () => api<ForgettingReport>(`/api/evals/runs/${evalRunId}/forgetting`),
    enabled: !!evalRunId,
    refetchInterval: (q) => (q.state.data?.status === "running" || !q.state.data ? 2000 : false),
  });
}

/** Training data written by a bigger model: drafts the user accepts one by one. */
export interface Draft {
  id: string;
  question: string;
  answer: string;
  meta: {
    source_model: string;
    topic?: string;
    language: string;
    created_at: string;
    /** a draft made from a row: a translation (it replaces the row) or another way to ask */
    mode?: "generate" | "translate" | "rephrase";
    replaces?: { file: string; line: number };
    /** written from this document (Documents page) */
    source_document?: string;
  };
}

export interface DraftJob {
  ai_id: string;
  topic: string;
  count: number;
  language: string;
  teacher: string;
  state: "running" | "done" | "failed" | "cancelled";
  made: number;
  dropped: number;
  error: string | null;
  /** generate (from a topic; count = drafts), document (from a document; topic = its name) or
   * translate / rephrase (rows of a file; count = rows) */
  mode?: "generate" | "document" | "translate" | "rephrase";
}

export function useDrafts(id: string) {
  return useQuery({
    queryKey: [...KEY, id, "drafts"],
    queryFn: () => api<{ drafts: Draft[]; job: DraftJob | null }>(`/api/myai/${id}/drafts`),
    refetchInterval: (q) => (q.state.data?.job?.state === "running" ? 1500 : false),
  });
}

export interface GeneralMixStatus {
  rows: number;
  prompts: number;
  model: string | null;
  job: { model: string; total: number; done: number; state: "running" | "done" | "failed" | "cancelled"; error: string | null } | null;
}

/** The general answers (the base model's own) a run can mix in against forgetting. */
export function useGeneralMix(id: string, enabled: boolean) {
  return useQuery({
    queryKey: [...KEY, id, "general-mix"],
    queryFn: () => api<GeneralMixStatus>(`/api/myai/${id}/general-mix`),
    enabled,
    refetchInterval: (q) => (q.state.data?.job?.state === "running" ? 1500 : false),
  });
}

export function useGeneralMixActions(id: string) {
  const qc = useQueryClient();
  const set = (d: GeneralMixStatus) => qc.setQueryData([...KEY, id, "general-mix"], d);
  return {
    build: useMutation({
      mutationFn: (body: { provider: string; model: string }) =>
        api<GeneralMixStatus>(`/api/myai/${id}/general-mix`, { method: "POST", body: JSON.stringify(body) }),
      onSuccess: set,
    }),
    cancel: useMutation({
      mutationFn: () => api<GeneralMixStatus>(`/api/myai/${id}/general-mix/cancel`, { method: "POST" }),
      onSuccess: set,
    }),
  };
}

export function useDraftActions(id: string) {
  const qc = useQueryClient();
  const set = (d: { drafts: Draft[]; job: DraftJob | null }) => {
    qc.setQueryData([...KEY, id, "drafts"], d);
    void qc.invalidateQueries({ queryKey: [...KEY, id] });
  };
  return {
    generate: useMutation({
      mutationFn: (body: { provider: string; model: string; topic: string; count: number; language: string }) =>
        api<{ drafts: Draft[]; job: DraftJob | null }>(`/api/myai/${id}/drafts/generate`, { method: "POST", body: JSON.stringify(body) }),
      onSuccess: set,
    }),
    fromDocument: useMutation({
      mutationFn: (body: { provider: string; model: string; document_id: string; count: number; language: string }) =>
        api<{ drafts: Draft[]; job: DraftJob | null }>(`/api/myai/${id}/drafts/from-document`, { method: "POST", body: JSON.stringify(body) }),
      onSuccess: set,
    }),
    rework: useMutation({
      mutationFn: (body: { provider: string; model: string; mode: "translate" | "rephrase"; file: string; target: string; limit: number }) =>
        api<{ drafts: Draft[]; job: DraftJob | null }>(`/api/myai/${id}/drafts/rework`, { method: "POST", body: JSON.stringify(body) }),
      onSuccess: set,
    }),
    cancel: useMutation({
      mutationFn: () => api<{ drafts: Draft[]; job: DraftJob | null }>(`/api/myai/${id}/drafts/cancel`, { method: "POST" }),
      onSuccess: set,
    }),
    accept: useMutation({
      mutationFn: ({ draftId, question, answer }: { draftId: string; question?: string; answer?: string }) =>
        api<{ drafts: Draft[]; job: DraftJob | null }>(`/api/myai/${id}/drafts/${draftId}/accept`, {
          method: "POST",
          body: JSON.stringify({ question, answer }),
        }),
      onSuccess: set,
    }),
    reject: useMutation({
      mutationFn: (draftId: string) => api<{ drafts: Draft[]; job: DraftJob | null }>(`/api/myai/${id}/drafts/${draftId}`, { method: "DELETE" }),
      onSuccess: set,
    }),
    all: useMutation({
      mutationFn: (what: "accept" | "reject") => api<{ drafts: Draft[]; job: DraftJob | null }>(`/api/myai/${id}/drafts/${what}-all`, { method: "POST" }),
      onSuccess: set,
    }),
  };
}

export function useRuns(id: string, refresh: unknown) {
  return useQuery({ queryKey: [...KEY, id, "runs", refresh], queryFn: () => api<TrainRun[]>(`/api/myai/${id}/runs`) });
}

/** A run's answers to the same few questions at each checkpoint. */
export interface CheckpointSamples {
  step: number;
  answers: { prompt: string; answer: string }[];
}

export function useSamples(id: string, run: string, enabled: boolean) {
  return useQuery({
    queryKey: [...KEY, id, "samples", run],
    queryFn: () => api<CheckpointSamples[]>(`/api/myai/${id}/runs/${encodeURIComponent(run)}/samples`),
    enabled,
  });
}

/** A checkpoint a run kept (the newest and the best are kept), with its validation loss. */
export interface RunCheckpoint {
  step: number;
  bytes: number;
  eval_loss: number | null;
  best: boolean;
  adapter: boolean;
}

export function useCheckpoints(id: string, run: string, enabled: boolean) {
  return useQuery({
    queryKey: [...KEY, id, "checkpoints", run],
    queryFn: () => api<RunCheckpoint[]>(`/api/myai/${id}/runs/${encodeURIComponent(run)}/checkpoints`),
    enabled,
  });
}

/** Questions in the AI's data now that a run has not trained on (known: the run's questions are on record). */
export interface RunNewData {
  known: boolean;
  total: number;
  new?: number;
  seen?: number;
}

export function useRunNewData(id: string, run: string | null) {
  return useQuery({
    queryKey: [...KEY, id, "new-data", run],
    queryFn: () => api<RunNewData>(`/api/myai/${id}/runs/${encodeURIComponent(run ?? "")}/new-data`),
    enabled: !!run,
  });
}

// --- Getting ready to train (first-time setup) --------------------------------------------

export interface SetupTask {
  task: "train_env" | "llama_cpp";
  status: "running" | "finished" | "failed" | "stopped";
  exit_code: number | null;
  output: string[];
}

export interface TrainingSetup {
  python: string;
  python_found: boolean;
  llama_cpp: boolean;
  visual_cpp: boolean | null;
  /** a Python 3.10-3.12 that can make the training environment (e.g. "py -3.11"), or null */
  base_python: string | null;
  /** where the training environment and llama.cpp go (the data folder; web and desktop alike) */
  tools_folder: string;
  git: boolean;
  /** The PyTorch CUDA build that suits this graphics card */
  cuda_suggested?: string;
  task: SetupTask | null;
}

export function useTrainingSetup() {
  return useQuery({
    queryKey: ["training", "setup"],
    queryFn: () => api<TrainingSetup>("/api/training/setup"),
    refetchInterval: (q) => (q.state.data?.task?.status === "running" ? 1500 : 15_000),
  });
}

export function useRunSetup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ task, cuda }: { task: SetupTask["task"]; cuda?: string }) =>
      api<SetupTask>(`/api/training/setup/${task}`, { method: "POST", body: JSON.stringify({ cuda: cuda ?? "cu126" }) }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["training"] }),
  });
}

export function useStopSetup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<{ task: SetupTask | null }>("/api/training/setup-stop", { method: "POST" }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["training"] }),
  });
}

export const deleteRunPreview = (id: string, run: string) =>
  api<{ bytes: number; gguf: string | null; registered: boolean; chats: number }>(`/api/myai/${id}/runs/${run}/delete-preview`);

/** Delete a run: its GGUF (gone from LM Studio), checkpoints and trained version. */
export function useDeleteRun(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (run: string) =>
      api<{ deleted: string; bytes: number; chats_moved: number }>(`/api/myai/${id}/runs/${run}`, { method: "DELETE" }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: KEY });
      void qc.invalidateQueries({ queryKey: ["chat"] });
    },
  });
}

/** Base models to train from (checked on Hugging Face; the license is the user's to read). */
export interface BaseModel {
  repo: string;
  /** null for a model found only in the download cache (not in the checked list) */
  params_b: number | null;
  license: string | null;
  note: "measured" | "thai_untested" | "downloaded" | "original" | null;
  answers_only: boolean;
  /** size in the Hugging Face cache on this PC, or null when not downloaded yet */
  downloaded_bytes?: number | null;
  /** for an original: the GGUF model downloaded for chat it belongs to, its weights' size, and
   * whether Hugging Face asks for a login and the license to be accepted */
  from_gguf?: string;
  /** params_b guessed from the weights' size (2 bytes each), not checked */
  params_estimated?: boolean;
  weights_bytes?: number | null;
  gated?: boolean;
}

export interface OriginalLookup {
  gguf: string;
  original?: string;
  status: "trainable" | "no_weights" | "not_chat" | "no_base_model" | "lookup_failed";
  license?: string | null;
  weights_bytes?: number;
  gated?: boolean;
}

export function useOriginals() {
  return useQuery({
    queryKey: ["training", "originals"],
    queryFn: () => api<{ checked_at: string | null; items: OriginalLookup[] }>("/api/training/originals"),
  });
}

/** Ask Hugging Face for the originals of the downloaded GGUF models (network, on request). */
export function useFindOriginals() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<{ checked_at: string; items: OriginalLookup[] }>("/api/training/originals", { method: "POST" }),
    onSuccess: (d) => {
      qc.setQueryData(["training", "originals"], d);
      void qc.invalidateQueries({ queryKey: ["training", "base-models"] });
    },
  });
}

export function useBaseModels() {
  return useQuery({ queryKey: ["training", "base-models"], queryFn: () => api<BaseModel[]>("/api/training/base-models"), staleTime: Infinity });
}

/** One AI as one .zip (settings, data, trained versions; training runs if asked). */
export const packageUrl = (id: string, training: boolean) => `/api/myai/${id}/package?training=${training}`;

export interface PackageImport {
  ai: MyAI;
  /** runs registered on this PC (the AI can be used) */
  registered: string[];
  /** runs not registered yet (e.g. LM Studio does not list the model yet) */
  pending: { run: string; code: string }[];
}

/** Uploads a .zip from "Download as .zip"; `onProgress` gets 0..1 (the file can be gigabytes). */
export function importPackage(file: File, onProgress: (share: number) => void): Promise<PackageImport> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/myai/package");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onerror = () => reject(new ApiError("NETWORK"));
    xhr.onload = () => {
      let data: { error?: { code?: string; params?: Record<string, unknown> } } | null;
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        data = null;
      }
      if (xhr.status >= 200 && xhr.status < 300 && data) resolve(data as unknown as PackageImport);
      else reject(new ApiError(data?.error?.code ?? "UNKNOWN", data?.error?.params ?? { code: xhr.status }, xhr.status));
    };
    xhr.send(file);
  });
}

