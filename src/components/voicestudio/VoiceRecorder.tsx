import type { Voice } from "@/api/voices";

/** Recording sessions and takes (V3); filled in by the next step. */
export function VoiceRecorder({ voice }: { voice: Voice }) {
  return voice.consent_ok ? null : null;
}
