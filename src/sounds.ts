// Beeps (Web Audio) and the spoken lines: recorded clips in a natural voice where the build
// made them (scripts/voice), otherwise the tablet's speech synthesis. All of it fails quietly:
// the timer must work on a tablet with no sound.

import { clipName, type VoiceManifest } from "./voice-lines";

/** Voice picker values for the recorded voices start with this; the rest are voiceURIs. */
export const NATURAL = "natural:";

export class Sounds {
  enabled = true;
  /** Chosen voice: NATURAL + id for a recorded one, a voiceURI, or null for the tablet's default. */
  voiceURI: string | null = null;
  /** The recorded voices and clips, once voice/manifest.json has loaded. */
  natural: VoiceManifest | null = null;
  private ctx: AudioContext | null = null;
  private clips = new Map<string, Promise<AudioBuffer | null>>();
  private playing: AudioBufferSourceNode | null = null;
  private saying = 0; // bumps on every say/quiet, so a clip that loads late doesn't talk over a newer line

  /** Loads the list of recorded voices; resolves to [] when the build made none (e.g. npm run dev). */
  async loadNatural(): Promise<VoiceManifest["voices"]> {
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}voice/manifest.json`, { cache: "no-cache" });
      const manifest = (await res.json()) as VoiceManifest;
      if (!Array.isArray(manifest.voices) || !Array.isArray(manifest.clips)) return [];
      this.natural = manifest;
      return manifest.voices;
    } catch {
      return [];
    }
  }

  private naturalVoice(): string | null {
    const id = this.voiceURI?.startsWith(NATURAL) ? this.voiceURI.slice(NATURAL.length) : null;
    return id && this.natural?.voices.some((v) => v.id === id) ? id : null;
  }

  private clipUrl(text: string): string | null {
    const voice = this.naturalVoice();
    const name = clipName(text);
    if (!voice || !this.natural?.clips.includes(name)) return null;
    return `${import.meta.env.BASE_URL}voice/${voice}/${name}.mp3`;
  }

  private clip(url: string): Promise<AudioBuffer | null> {
    let buffer = this.clips.get(url);
    if (!buffer) {
      const ctx = this.ctx;
      buffer = ctx
        ? fetch(url)
            .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
            .then((data) => ctx.decodeAudioData(data))
            .catch(() => null)
        : Promise.resolve(null);
      // A failed load can be tried again later (the tablet may have been offline).
      void buffer.then((b) => b ?? this.clips.delete(url));
      this.clips.set(url, buffer);
    }
    return buffer;
  }

  /** Fetches the clips for these lines now, so they play without a gap mid-workout. */
  preload(texts: string[]) {
    if (!this.enabled || !this.ctx) return;
    for (const text of texts) {
      const url = this.clipUrl(text);
      if (url) void this.clip(url);
    }
  }

  /** English voices the tablet offers (all voices if it has no English ones), sorted. */
  voices(): SpeechSynthesisVoice[] {
    if (!("speechSynthesis" in window)) return [];
    try {
      const all = speechSynthesis.getVoices();
      const english = all.filter((v) => v.lang.toLowerCase().startsWith("en"));
      return (english.length ? english : all)
        .slice()
        .sort((a, b) => a.lang.localeCompare(b.lang) || a.name.localeCompare(b.name));
    } catch {
      return [];
    }
  }

  /** Calls back now and whenever the tablet finishes loading its voices. */
  onVoicesChanged(cb: () => void) {
    if (!("speechSynthesis" in window)) return;
    try {
      speechSynthesis.addEventListener("voiceschanged", cb);
    } catch {
      /* older browsers: the list we have is the list */
    }
    cb();
  }

  /** Call from a tap: browsers only allow audio that a user gesture started. */
  unlock() {
    if (!this.enabled) return;
    try {
      // Safari: mix beeps with music from Spotify instead of stopping it.
      const nav = navigator as Navigator & { audioSession?: { type: string } };
      if (nav.audioSession) nav.audioSession.type = "ambient";
    } catch {
      /* older browsers */
    }
    try {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      this.ctx ??= Ctx ? new Ctx() : null;
      void this.ctx?.resume();
    } catch {
      this.ctx = null;
    }
  }

  private beep(freq: number, ms: number, at = 0) {
    if (!this.enabled || !this.ctx) return;
    try {
      const t = this.ctx.currentTime + at;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.3, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + ms / 1000 + 0.02);
    } catch {
      /* no sound */
    }
  }

  tick() {
    this.beep(660, 120);
  }

  go() {
    this.beep(990, 350);
  }

  done() {
    this.beep(660, 150);
    this.beep(880, 150, 0.18);
    this.beep(1180, 400, 0.36);
  }

  say(text: string) {
    if (!this.enabled) return;
    const turn = ++this.saying;
    this.stopClip();
    const url = this.ctx ? this.clipUrl(text) : null;
    if (!url) return this.speak(text);
    this.cancelSpeech();
    void this.clip(url).then((buffer) => {
      if (turn !== this.saying) return; // something newer was said (or it was hushed) meanwhile
      if (buffer && this.ctx) this.playClip(buffer);
      else this.speak(text); // no clip after all: the tablet's voice beats silence
    });
  }

  private playClip(buffer: AudioBuffer) {
    try {
      const source = this.ctx!.createBufferSource();
      source.buffer = buffer;
      source.connect(this.ctx!.destination);
      source.start();
      this.playing = source;
    } catch {
      /* no sound */
    }
  }

  private stopClip() {
    try {
      this.playing?.stop();
    } catch {
      /* already done */
    }
    this.playing = null;
  }

  private cancelSpeech() {
    try {
      if ("speechSynthesis" in window) speechSynthesis.cancel();
    } catch {
      /* nothing to stop */
    }
  }

  private speak(text: string) {
    if (!("speechSynthesis" in window)) return;
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 1;
      // A recorded voice with a line it has no clip for falls back to the tablet's default.
      const voice = this.voiceURI ? this.voices().find((v) => v.voiceURI === this.voiceURI) : undefined;
      if (voice) {
        u.voice = voice;
        u.lang = voice.lang;
      }
      speechSynthesis.speak(u);
    } catch {
      /* no voice */
    }
  }

  quiet() {
    this.saying++;
    this.stopClip();
    this.cancelSpeech();
  }
}
