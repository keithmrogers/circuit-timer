import "./style.css";
import { formAnimation } from "./form";
import { parseSpotify, spotifyUrl } from "./music";
import { buildPlan, totalSeconds, type Choices, type Phase } from "./plan";
import { drawing, findRoutine, ROUTINES, type Move, type Routine } from "./routines";
import { NATURAL, Sounds } from "./sounds";
import { greetingLine, restLine, routineLines, SWITCH_SIDES, tipLines } from "./voice-lines";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

const RING = 2 * Math.PI * 52;
const STORAGE_KEY = "circuit-timer:routine";
// One voice per routine, so each person keeps the voice they picked.
const voiceKey = (routineId: string) => `circuit-timer:voice:${routineId}`;
// One playlist per routine, so each person gets their own music.
const musicKey = (routineId: string) => `circuit-timer:music:${routineId}`;

let routine: Routine = ROUTINES[0];
let plan: Phase[] = [];
let index = 0;
let endsAt = 0; // Date.now() when the current phase ends
let pausedLeft: number | null = null; // ms left, while paused
let lastShown = -1;
let switched = false; // "Switch sides" said for this phase
let tipped = false; // form reminder given for this phase
const lastTip = new Map<string, string>(); // per move, so rounds don't repeat the same reminder
/** How far into a move the voice gives its form reminder (before any "Switch sides" at halfway). */
const TIP_AT_MS = 8_000;
let timer: number | undefined;
let wakeLock: { release(): Promise<void> } | null = null;
const sounds = new Sounds();

// ---------- routine choice (URL ?routine= wins, then the last one used) ----------

function savedRoutineId(): string | null {
  const fromUrl = new URLSearchParams(location.search).get("routine");
  if (findRoutine(fromUrl)) return fromUrl;
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function load(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function store(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* private mode: just don't remember */
  }
}

// ---------- music ----------

function renderMusic() {
  const ref = parseSpotify(load(musicKey(routine.id)) ?? "");
  const play = $<HTMLAnchorElement>("music-play");
  play.hidden = !ref;
  if (ref) play.href = spotifyUrl(ref);
  $("music-edit").textContent = ref ? "Change" : "Add music";
  $("music-edit").hidden = false;
  $("music-remove").hidden = !ref;
  $("music-form").hidden = true;
  $<HTMLInputElement>("music-link").value = ref ? spotifyUrl(ref) : "";
  $("music-hint").textContent = "In Spotify: open the playlist, tap ··· then Share, then Copy link.";
  $("music-hint").classList.remove("error");
}

function editMusic() {
  $("music-form").hidden = false;
  $("music-edit").hidden = true;
  $<HTMLInputElement>("music-link").focus();
}

function saveMusic(e: Event) {
  e.preventDefault();
  const raw = $<HTMLInputElement>("music-link").value;
  const ref = parseSpotify(raw);
  if (!ref) {
    $("music-hint").textContent = "That doesn't look like a Spotify link. Copy it from Spotify's Share menu.";
    $("music-hint").classList.add("error");
    return;
  }
  store(musicKey(routine.id), spotifyUrl(ref));
  renderMusic();
}

// ---------- voice ----------

// The recorded natural voices (when the build made them) come first and are the default;
// then "Tablet default" and the tablet's own voices.
function renderVoices() {
  const natural = (sounds.natural?.voices ?? []).map((v) => ({ value: NATURAL + v.id, label: v.label }));
  const tablet = sounds.voices().map((v) => ({ value: v.voiceURI, label: `${v.name} (${v.lang})` }));
  const option = (o: { value: string; label: string }) =>
    `<option value="${escapeAttr(o.value)}">${escapeHtml(o.label)}</option>`;
  $("voice-row").hidden = natural.length + tablet.length === 0;
  const select = $<HTMLSelectElement>("voice");
  select.innerHTML = [...natural.map(option), option({ value: "", label: "Tablet default" }), ...tablet.map(option)].join("");
  // Nothing saved: the first natural voice. "" saved: the tablet default, picked on purpose.
  const saved = load(voiceKey(routine.id));
  const known = [...natural, ...tablet].some((o) => o.value === saved);
  sounds.voiceURI = saved !== null && known ? saved : saved === "" ? null : (natural[0]?.value ?? null);
  select.value = sounds.voiceURI ?? "";
}

function escapeHtml(text: string) {
  return text.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c] as string);
}

function escapeAttr(text: string) {
  return escapeHtml(text).replace(/"/g, "&quot;");
}

function saveRoutineId(id: string) {
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    /* private mode: just don't remember */
  }
}

function radios(container: HTMLElement, name: string, values: number[], checked: number, label: (v: number) => string) {
  container.innerHTML = values
    .map(
      (v) =>
        `<label><input type="radio" name="${name}" value="${v}"${v === checked ? " checked" : ""} /><span>${label(v)}</span></label>`,
    )
    .join("");
}

function selectRoutine(r: Routine) {
  routine = r;
  saveRoutineId(r.id);
  document.body.dataset.routine = r.id;
  document.body.style.setProperty("--accent", r.theme.accent);
  document.body.style.setProperty("--accent-soft", r.theme.soft);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", r.theme.accent);
  document.title = r.name;

  $("setup-title").textContent = r.name;
  $("tagline").textContent = r.tagline;
  $("equipment").textContent = r.equipment ? `You'll need: ${r.equipment}` : "";
  $("equipment").hidden = !r.equipment;

  radios($("rounds-choices"), "rounds", r.roundsOptions, r.defaultRounds, String);
  radios($("work-choices"), "work", r.workOptions, r.defaultWork, (v) => `${v} sec`);
  document
    .querySelectorAll('input[name="rounds"], input[name="work"]')
    .forEach((el) => el.addEventListener("change", updateTotal));

  $("move-list").innerHTML = r.moves
    .map(
      (m) =>
        `<li><button type="button" class="move" data-move="${m.id}">` +
        `<svg viewBox="0 0 160 92" aria-hidden="true">${drawing(m)}</svg><span>${m.name}</span></button></li>`,
    )
    .join("");
  for (const btn of document.querySelectorAll<HTMLButtonElement>("#move-list button.move")) {
    btn.addEventListener("click", () => {
      const m = r.moves.find((x) => x.id === btn.dataset.move);
      if (m) showForm(m);
    });
  }

  renderVoices();
  renderMusic();
  for (const input of document.querySelectorAll<HTMLInputElement>('input[name="routine"]')) {
    input.checked = input.value === r.id;
  }
  updateTotal();
}

function renderRoutineList() {
  $("routine-list").innerHTML = ROUTINES.map(
    (r) =>
      `<label class="routine" style="--accent:${r.theme.accent};--accent-soft:${r.theme.soft}">` +
      `<input type="radio" name="routine" value="${r.id}" />` +
      `<span><b>${r.name}</b><small>${r.moves.length} moves</small></span></label>`,
  ).join("");
  for (const input of document.querySelectorAll<HTMLInputElement>('input[name="routine"]')) {
    input.addEventListener("change", () => {
      const r = findRoutine(input.value);
      if (r) selectRoutine(r);
    });
  }
}

function readChoices(): Choices {
  const val = (name: string) =>
    (document.querySelector(`input[name="${name}"]:checked`) as HTMLInputElement | null)?.value;
  return {
    rounds: Number(val("rounds") ?? routine.defaultRounds),
    workSeconds: Number(val("work") ?? routine.defaultWork),
  };
}

function updateTotal() {
  const minutes = Math.round(totalSeconds(buildPlan(routine, readChoices())) / 60);
  $("total").textContent = `About ${minutes} minutes`;
}

// ---------- the workout ----------

function showScreen(name: "setup" | "run" | "done") {
  document.body.dataset.screen = name;
  for (const id of ["setup", "run", "done"]) $(id).hidden = id !== name;
}

function nextWorkAfter(i: number): Phase | undefined {
  return plan.slice(i + 1).find((p) => p.kind === "work" || p.kind === "cool-down");
}

function enterPhase(i: number) {
  index = i;
  const phase = plan[i];
  endsAt = Date.now() + phase.seconds * 1000;
  pausedLeft = null;
  lastShown = -1;
  switched = false;
  tipped = false;
  $("tip").hidden = true;

  document.body.dataset.phase = phase.kind;
  $("move-name").textContent = phase.move.name;
  $("cue").textContent = phase.move.cue;
  $("switch").hidden = true;
  const art = $("art") as unknown as SVGSVGElement;
  art.innerHTML = drawing(phase.move);
  art.setAttribute("aria-label", `Drawing of ${phase.move.name}`);
  renderFeel(phase.move);

  const rounds = plan.reduce((n, p) => Math.max(n, p.round ?? 0), 0);
  $("round").textContent = phase.round ? `Round ${phase.round} of ${rounds}` : "";
  $("step").textContent = `${i + 1} / ${plan.length}`;
  $("overall-bar").style.width = `${(i / plan.length) * 100}%`;

  const next = nextWorkAfter(i);
  $("next").textContent = next ? `Next: ${next.move.name}` : "Last one!";
  $("pause").textContent = "Pause";

  if (phase.kind === "rest" && next) sounds.say(restLine(next.move));
  else if (phase.kind !== "ready") sounds.say(phase.move.name);
  if (i > 0) sounds.go();

  render();
}

function feelHtml(move: Move): string {
  const feel = move.feel;
  if (!feel) return "";
  const chips = (names: string[], cls: string) =>
    names.map((n) => `<span class="chip ${cls}"><i aria-hidden="true"></i>${escapeHtml(n)}</span>`).join("");
  return (
    `<span class="feel-label">Feel it most:</span>${chips(feel.main, "main")}` +
    (feel.also?.length ? `<span class="feel-label">A little:</span>${chips(feel.also, "also")}` : "")
  );
}

function renderFeel(move: Move) {
  $("feel").hidden = !move.feel;
  $("feel").innerHTML = feelHtml(move);
  $("howto").hidden = !move.form;
}

// ---------- "Am I doing it right?" ----------

let pausedForForm = false;

function showForm(move: Move) {
  if (!move.form) return;
  const dialog = $<HTMLDialogElement>("form-dialog");
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  $("form-title").textContent = move.name;
  const art = $("form-art") as unknown as SVGSVGElement;
  art.innerHTML = formAnimation(move.form, reduced);
  art.setAttribute("aria-label", `${move.name}, done right`);
  $("form-feel").innerHTML = feelHtml(move);
  $("form-tips").innerHTML =
    move.form.tips.map((t) => `<li class="do">${escapeHtml(t)}</li>`).join("") +
    (move.form.avoid ?? []).map((t) => `<li class="avoid"><b>Avoid:</b> ${escapeHtml(t)}</li>`).join("");
  // Watching the demo shouldn't eat the work time.
  pausedForForm = timer !== undefined && pausedLeft === null;
  if (pausedForForm) togglePause();
  if (typeof dialog.showModal === "function") dialog.showModal();
  else dialog.setAttribute("open", "");
}

/** One of the move's tips or things to avoid, at random, not the same as last time. */
function pickTip(move: Move, random = Math.random): string | null {
  const pool = tipLines(move);
  const fresh = pool.length > 1 ? pool.filter((t) => t !== lastTip.get(move.id)) : pool;
  const tip = fresh[Math.floor(random() * fresh.length)] ?? null;
  if (tip) lastTip.set(move.id, tip);
  return tip;
}

function render() {
  const phase = plan[index];
  const left = pausedLeft ?? Math.max(0, endsAt - Date.now());
  const shown = Math.ceil(left / 1000);
  if (shown !== lastShown) {
    $("seconds").textContent = String(shown);
    if (pausedLeft === null && shown > 0 && shown <= 3 && lastShown !== -1) sounds.tick();
    lastShown = shown;
  }
  const elapsed = phase.seconds * 1000 - left;
  if (phase.kind === "work" && !tipped && pausedLeft === null && elapsed >= TIP_AT_MS && left > 3_000) {
    tipped = true;
    const tip = pickTip(phase.move);
    if (tip) {
      $("tip").textContent = tip;
      $("tip").hidden = false;
      sounds.say(tip);
    }
  }
  if (phase.move.switchHalfway && !switched && left <= (phase.seconds * 1000) / 2) {
    switched = true;
    $("switch").hidden = false;
    sounds.say(SWITCH_SIDES);
    sounds.go();
  }
  const fraction = phase.seconds > 0 ? left / (phase.seconds * 1000) : 0;
  $("ring").style.strokeDashoffset = String(RING * (1 - fraction));
}

function tick() {
  if (pausedLeft !== null) return;
  if (Date.now() >= endsAt) {
    if (index + 1 < plan.length) enterPhase(index + 1);
    else finish();
    return;
  }
  render();
}

async function keepAwake() {
  try {
    const nav = navigator as Navigator & { wakeLock?: { request(t: "screen"): Promise<{ release(): Promise<void> }> } };
    wakeLock = (await nav.wakeLock?.request("screen")) ?? null;
  } catch {
    wakeLock = null; // not supported or not allowed: the screen may sleep
  }
}

function letSleep() {
  wakeLock?.release().catch(() => undefined);
  wakeLock = null;
}

function start() {
  sounds.enabled = ($("sound") as HTMLInputElement).checked;
  sounds.unlock(); // inside the tap, so iPad lets us play sound
  sounds.preload(routineLines(routine));
  plan = buildPlan(routine, readChoices());
  showScreen("run");
  enterPhase(0);
  window.clearInterval(timer);
  timer = window.setInterval(tick, 100);
  void keepAwake();
}

function stop() {
  window.clearInterval(timer);
  timer = undefined;
  sounds.quiet();
  letSleep();
  delete document.body.dataset.phase;
}

function finish() {
  stop();
  sounds.done();
  const { rounds } = readChoices();
  $("done-summary").textContent =
    `You did ${rounds} ${rounds === 1 ? "round" : "rounds"} of ${routine.moves.length} moves.`;
  showScreen("done");
}

function togglePause() {
  if (pausedLeft === null) {
    pausedLeft = Math.max(0, endsAt - Date.now());
    $("pause").textContent = "Go";
    sounds.quiet();
  } else {
    endsAt = Date.now() + pausedLeft;
    pausedLeft = null;
    $("pause").textContent = "Pause";
  }
  render();
}

function skip() {
  if (index + 1 < plan.length) enterPhase(index + 1);
  else finish();
}

$("start").addEventListener("click", start);
$("music-edit").addEventListener("click", editMusic);
$("music-form").addEventListener("submit", saveMusic);
$("music-remove").addEventListener("click", () => {
  store(musicKey(routine.id), null);
  renderMusic();
});
$("howto").addEventListener("click", () => showForm(plan[index].move));
$<HTMLDialogElement>("form-dialog").addEventListener("close", () => {
  ($("form-art") as unknown as SVGSVGElement).innerHTML = "";
  if (pausedForForm && pausedLeft !== null && timer !== undefined) togglePause();
  pausedForForm = false;
});
$<HTMLSelectElement>("voice").addEventListener("change", (e) => {
  const value = (e.target as HTMLSelectElement).value;
  sounds.voiceURI = value || null;
  store(voiceKey(routine.id), value); // "" too, so picking the tablet default sticks
});
$("voice-test").addEventListener("click", () => {
  sounds.enabled = true;
  sounds.unlock();
  sounds.say(greetingLine(routine));
});
$("pause").addEventListener("click", togglePause);
$("skip").addEventListener("click", skip);
$("quit").addEventListener("click", () => {
  stop();
  showScreen("setup");
});
$("again").addEventListener("click", () => showScreen("setup"));
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && timer !== undefined) void keepAwake();
});

renderRoutineList();
sounds.onVoicesChanged(() => renderVoices());
void sounds.loadNatural().then((voices) => voices.length && renderVoices());
selectRoutine(findRoutine(savedRoutineId()) ?? ROUTINES[0]);
showScreen("setup");
