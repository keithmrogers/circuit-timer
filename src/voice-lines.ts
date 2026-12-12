// Everything the app says out loud, in one place, so the build can record each line
// ahead of time (scripts/voice-lines.ts) and the app can find the clip for a line.

import type { Move, Routine } from "./routines";

export const SWITCH_SIDES = "Switch sides";

export const restLine = (next: Move) => `Rest. Next, ${next.name}.`;

export const greetingLine = (routine: Routine) => `Hi! Next up, ${routine.moves[0].name}.`;

/** The form reminders a move can give: its tips, then each thing to avoid. */
export function tipLines(move: Move): string[] {
  const form = move.form;
  if (!form) return [];
  return [
    ...form.tips,
    ...(form.avoid ?? []).map((a) => `Watch out for ${a.charAt(0).toLowerCase()}${a.slice(1)}`),
  ];
}

/** Every line a routine can say, without repeats. */
export function routineLines(routine: Routine): string[] {
  const named = [routine.warmUp, ...routine.moves, routine.coolDown];
  return [
    ...new Set([
      greetingLine(routine),
      SWITCH_SIDES,
      ...named.map((m) => m.name),
      // A rest names whatever comes next: any move, or the cool down.
      ...[...routine.moves, routine.coolDown].map(restLine),
      ...routine.moves.flatMap(tipLines),
    ]),
  ];
}

/** File name (without extension) of a line's clip: a hash of its exact text (FNV-1a, 32-bit). */
export function clipName(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

/** What the build writes to voice/manifest.json next to the clips. */
export interface VoiceManifest {
  voices: { id: string; label: string }[];
  /** clipName()s that every voice has. */
  clips: string[];
}
