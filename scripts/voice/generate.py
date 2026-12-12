"""Records every spoken line in natural-sounding voices (Kokoro, an open text-to-speech model
that runs on the CPU), so the tablet plays clips instead of its built-in robot voice.

    node scripts/voice/lines.ts > voice-lines.json
    python scripts/voice/generate.py voice-lines.json public/voice --model kokoro-v1.0.onnx --voices voices-v1.0.bin

Writes <out>/<voice id>/<clip>.mp3 for each line and <out>/manifest.json. The Dockerfile runs
this during the image build; the model files come from the kokoro-onnx GitHub release.
Needs: pip install kokoro-onnx soundfile
"""

import argparse
import json
import pathlib
import time

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

# Voice id in the app -> (Kokoro voice, Kokoro language, label in the Voice picker).
# Kokoro voice names: af_/am_ = American woman/man, bf_/bm_ = British woman/man.
VOICES = {
    "heart": ("af_heart", "en-us", "Heart (natural, US)"),
    "michael": ("am_michael", "en-us", "Michael (natural, US)"),
    "emma": ("bf_emma", "en-gb", "Emma (natural, UK)"),
}
SPEED = 1.0
PAD_SECONDS = 0.08  # a little air either side, so the first word isn't clipped on play


def trim(samples: np.ndarray, rate: int) -> np.ndarray:
    """Cuts leading and trailing near-silence, then adds a short even pad."""
    loud = np.flatnonzero(np.abs(samples) > 0.01)
    if loud.size:
        samples = samples[loud[0] : loud[-1] + 1]
    pad = np.zeros(int(rate * PAD_SECONDS), dtype=samples.dtype)
    return np.concatenate([pad, samples, pad])


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("lines", help="JSON from scripts/voice/lines.ts")
    p.add_argument("out", help="output folder, e.g. public/voice")
    p.add_argument("--model", required=True)
    p.add_argument("--voices", required=True)
    args = p.parse_args()

    lines = json.loads(pathlib.Path(args.lines).read_text())
    out = pathlib.Path(args.out)
    kokoro = Kokoro(args.model, args.voices)

    start = time.monotonic()
    for voice_id, (kokoro_voice, lang, _label) in VOICES.items():
        folder = out / voice_id
        folder.mkdir(parents=True, exist_ok=True)
        for line in lines:
            samples, rate = kokoro.create(line["text"], voice=kokoro_voice, speed=SPEED, lang=lang)
            sf.write(folder / f"{line['clip']}.mp3", trim(samples, rate), rate, format="MP3")
        print(f"{voice_id}: {len(lines)} clips ({time.monotonic() - start:.0f} s so far)", flush=True)

    manifest = {
        "voices": [{"id": vid, "label": label} for vid, (_, _, label) in VOICES.items()],
        "clips": sorted(line["clip"] for line in lines),
    }
    (out / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")


if __name__ == "__main__":
    main()
