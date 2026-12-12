// Prints every line the app can say, with the clip file name for each, as JSON:
//   node scripts/voice/lines.ts > voice-lines.json
// generate.py reads that and records each line in each voice.
import { ROUTINES } from "../../src/routines.ts";
import { clipName, routineLines } from "../../src/voice-lines.ts";

const texts = [...new Set(ROUTINES.flatMap(routineLines))].sort();
const lines = texts.map((text) => ({ text, clip: clipName(text) }));

const clash = lines.find((l, i) => lines.findIndex((m) => m.clip === l.clip) !== i);
if (clash) throw new Error(`Two lines hash to ${clash.clip}; change the wording of one.`);

process.stdout.write(JSON.stringify(lines, null, 2) + "\n");
