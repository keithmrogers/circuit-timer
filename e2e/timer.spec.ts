import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { ROUTINES } from "../src/routines";
import { clipName, routineLines } from "../src/voice-lines";

const MOVES = [
  "Squats",
  "Wall push-ups",
  "Glute bridges",
  "Bear crawl",
  "Plank",
  "Step-back lunges",
  "Flamingo balance",
];

async function open(page: Page) {
  await page.clock.install();
  await page.goto("/");
  await page.getByLabel("Sounds and voice").uncheck(); // headless has no audio anyway
}

test("setup shows every move and the workout length", async ({ page }) => {
  await open(page);
  await expect(page.getByRole("heading", { name: "My Strength Circuit" })).toBeVisible();
  const list = page.getByRole("list", { name: "The moves" });
  for (const name of MOVES) await expect(list.getByText(name, { exact: true })).toBeVisible();

  // 2 rounds x 30 s: 5 + 120 + 14x30 + 12x20 + 60 + 60 = 905 s; 3 rounds = 1295 s
  await expect(page.locator("#total")).toHaveText("About 15 minutes");
  await page.locator('label:has(input[name="rounds"][value="3"])').click();
  await expect(page.locator("#total")).toHaveText("About 22 minutes");
});

test("phases follow the plan as time passes", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Start" }).click();

  const name = page.locator("#move-name");
  const seconds = page.getByRole("timer");
  await expect(name).toHaveText("Get ready");
  await expect(seconds).toHaveText("5");

  await page.clock.runFor(2_000);
  await expect(seconds).toHaveText("3");

  await page.clock.runFor(3_100);
  await expect(name).toHaveText("Warm up");
  await expect(page.locator("#next")).toHaveText("Next: Squats");

  await page.clock.runFor(120_100);
  await expect(name).toHaveText("Squats");
  await expect(page.locator("#round")).toHaveText("Round 1 of 2");
  await expect(seconds).toHaveText("30");
  await expect(page.getByRole("img", { name: "Drawing of Squats" })).toBeVisible();

  await page.clock.runFor(30_100);
  await expect(name).toHaveText("Rest");
  await expect(seconds).toHaveText("20");
  await expect(page.locator("#next")).toHaveText("Next: Wall push-ups");

  await page.clock.runFor(20_100);
  await expect(name).toHaveText("Wall push-ups");
});

test("pause stops the clock and Go resumes it", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Start" }).click();
  await page.getByRole("button", { name: "Skip" }).click(); // to the warm up
  await page.clock.runFor(10_000);
  await expect(page.getByRole("timer")).toHaveText("110");

  await page.getByRole("button", { name: "Pause" }).click();
  await page.clock.runFor(30_000);
  await expect(page.getByRole("timer")).toHaveText("110");

  await page.getByRole("button", { name: "Go" }).click();
  await page.clock.runFor(5_000);
  await expect(page.getByRole("timer")).toHaveText("105");
});

test("one round runs every move, then the cool down, then Great job", async ({ page }) => {
  await open(page);
  await page.locator('label:has(input[name="rounds"][value="1"])').click();
  await page.getByRole("button", { name: "Start" }).click();
  await page.getByRole("button", { name: "Skip" }).click(); // ready
  await page.getByRole("button", { name: "Skip" }).click(); // warm up

  const name = page.locator("#move-name");
  for (const [i, move] of MOVES.entries()) {
    await expect(name).toHaveText(move);
    await page.getByRole("button", { name: "Skip" }).click();
    if (i < MOVES.length - 1) {
      await expect(name).toHaveText("Rest");
      await page.getByRole("button", { name: "Skip" }).click();
    }
  }
  await expect(name).toHaveText("Cool down");
  await expect(page.locator("#next")).toHaveText("Last one!");

  await page.clock.runFor(60_100);
  await expect(page.getByRole("heading", { name: "Great job!" })).toBeVisible();
  await expect(page.locator("#done-summary")).toHaveText("You did 1 round of 7 moves.");

  await page.getByRole("button", { name: "Back to start" }).click();
  await expect(page.getByRole("button", { name: "Start" })).toBeVisible();
});

test("Stop goes back to the start screen", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Start" }).click();
  await page.getByRole("button", { name: "Stop" }).click();
  await expect(page.getByRole("button", { name: "Start" })).toBeVisible();
  await expect(page.getByRole("timer")).toBeHidden();
});

test.describe("routines", () => {
  const CHAIR_MOVES = [
    "Sit-to-stand",
    "Counter push-ups",
    "Seated shoulder press",
    "Side leg raises",
    "Band pull-aparts",
    "Counter kickbacks",
    "Seated march",
    "Calf raises",
  ];

  test("picking a routine swaps the moves, timings and title, and is remembered", async ({ page }) => {
    await open(page);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("My Strength Circuit");

    await page.locator('label:has(input[name="routine"][value="chair-counter"])').click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Chair & Counter Strength");
    await expect(page.locator("#equipment")).toContainText("sturdy chair");
    const list = page.getByRole("list", { name: "The moves" });
    for (const name of CHAIR_MOVES) await expect(list.getByText(name, { exact: true })).toBeVisible();
    await expect(list.getByText("Bear crawl")).toHaveCount(0);
    // 5 + 180 + 16x30 work + 14x30 rest + 120 between rounds + 180 = 1385 s
    await expect(page.locator("#total")).toHaveText("About 23 minutes");

    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Chair & Counter Strength");
  });

  test("?routine= opens that routine", async ({ page }) => {
    await page.clock.install();
    await page.goto("/?routine=chair-counter");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Chair & Counter Strength");
  });

  test("chair routine: 30 s rests and a switch-sides call halfway", async ({ page }) => {
    await page.clock.install();
    await page.goto("/?routine=chair-counter");
    await page.getByLabel("Sounds and voice").uncheck();
    await page.getByRole("button", { name: "Start" }).click();
    const name = page.locator("#move-name");
    const skip = page.getByRole("button", { name: "Skip" });

    await skip.click(); // ready
    await expect(name).toHaveText("Warm up");
    await expect(page.getByRole("timer")).toHaveText("180");
    await skip.click();
    await expect(name).toHaveText("Sit-to-stand");
    await page.clock.runFor(30_100);
    await expect(name).toHaveText("Rest");
    await expect(page.getByRole("timer")).toHaveText("30");
    await expect(page.locator("#cue")).toHaveText("Sit down, breathe, sip some water.");

    await skip.click(); // rest
    await skip.click(); // counter push-ups
    await skip.click(); // rest
    await skip.click(); // shoulder press
    await skip.click(); // rest
    await expect(name).toHaveText("Side leg raises");
    const banner = page.getByText("Switch sides!");
    await expect(banner).toBeHidden();
    await page.clock.runFor(14_000);
    await expect(banner).toBeHidden();
    await page.clock.runFor(1_200);
    await expect(banner).toBeVisible();
    await page.clock.runFor(15_000);
    await expect(name).toHaveText("Rest");
    await expect(banner).toBeHidden();
  });
});

// Headless Chromium has no voices, so stand in a fake speechSynthesis that records what it says.
async function fakeVoices(page: Page) {
  await page.addInitScript(() => {
    const voices = [
      { name: "Samantha", lang: "en-US", voiceURI: "samantha", default: true, localService: true },
      { name: "Daniel", lang: "en-GB", voiceURI: "daniel", default: false, localService: true },
      { name: "Amélie", lang: "fr-CA", voiceURI: "amelie", default: false, localService: true },
    ];
    const spoken: { text: string; voice: string | null }[] = [];
    (window as unknown as { spoken: typeof spoken }).spoken = spoken;
    class Utterance {
      text: string;
      voice: { name: string } | null = null;
      lang = "";
      rate = 1;
      constructor(text: string) {
        this.text = text;
      }
    }
    const synth = Object.assign(new EventTarget(), {
      getVoices: () => voices,
      speak: (u: Utterance) => spoken.push({ text: u.text, voice: u.voice?.name ?? null }),
      cancel: () => undefined,
    });
    Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true });
    Object.defineProperty(window, "SpeechSynthesisUtterance", { value: Utterance, configurable: true });
  });
}
const spoken = (page: Page) =>
  page.evaluate(() => (window as unknown as { spoken: { text: string; voice: string | null }[] }).spoken);


// Stands in for the voice/ folder the image build records: a manifest with two natural voices
// and the same real clip for every line. Returns the clip paths the page asked for.
const CLIP = readFileSync(new URL("./fixtures/clip.mp3", import.meta.url));
async function naturalVoices(page: Page, opts: { missing?: string[] } = {}) {
  const missing = new Set((opts.missing ?? []).map(clipName));
  const requested: string[] = [];
  const clips = [...new Set(ROUTINES.flatMap(routineLines).map(clipName))];
  await page.route("**/voice/manifest.json", (route) =>
    route.fulfill({
      json: {
        voices: [
          { id: "heart", label: "Heart (natural, US)" },
          { id: "emma", label: "Emma (natural, UK)" },
        ],
        clips,
      },
    }),
  );
  await page.route("**/voice/*/*.mp3", (route) => {
    const path = new URL(route.request().url()).pathname;
    requested.push(path);
    const name = path.split("/").pop()!.replace(".mp3", "");
    return missing.has(name)
      ? route.fulfill({ status: 404 })
      : route.fulfill({ body: CLIP, contentType: "audio/mpeg" });
  });
  return requested;
}

test.describe("voice", () => {
  test("lists English voices, tests the chosen one, and remembers it per routine", async ({ page }) => {
    await fakeVoices(page);
    await page.goto("/");
    const voice = page.getByLabel("Voice", { exact: true });
    await expect(voice.locator("option")).toHaveText(["Tablet default", "Daniel (en-GB)", "Samantha (en-US)"]);

    await voice.selectOption({ label: "Daniel (en-GB)" });
    await page.getByRole("button", { name: "Test" }).click();
    expect((await spoken(page)).at(-1)).toEqual({ text: "Hi! Next up, Squats.", voice: "Daniel" });

    // The other routine keeps its own choice.
    await page.locator('label:has(input[name="routine"][value="chair-counter"])').click();
    await expect(voice).toHaveValue("");
    await voice.selectOption({ label: "Samantha (en-US)" });

    await page.reload();
    await expect(voice).toHaveValue("samantha");
    await page.locator('label:has(input[name="routine"][value="kids"])').click();
    await expect(voice).toHaveValue("daniel");
  });

  test("the workout speaks in the chosen voice", async ({ page }) => {
    await fakeVoices(page);
    await page.clock.install();
    await page.goto("/");
    await page.getByLabel("Voice", { exact: true }).selectOption({ label: "Daniel (en-GB)" });
    await page.getByRole("button", { name: "Start" }).click();
    await page.getByRole("button", { name: "Skip" }).click(); // to the warm up
    expect((await spoken(page)).at(-1)).toEqual({ text: "Warm up", voice: "Daniel" });
  });

  test("natural voices come first and are the default; Test plays the recorded clip", async ({ page }) => {
    await fakeVoices(page);
    const clips = await naturalVoices(page);
    await page.goto("/");
    const voice = page.getByLabel("Voice", { exact: true });
    await expect(voice.locator("option")).toHaveText([
      "Heart (natural, US)",
      "Emma (natural, UK)",
      "Tablet default",
      "Daniel (en-GB)",
      "Samantha (en-US)",
    ]);
    await expect(voice).toHaveValue("natural:heart");

    await voice.selectOption({ label: "Emma (natural, UK)" });
    await page.getByRole("button", { name: "Test" }).click();
    await expect.poll(() => clips).toContain(`/voice/emma/${clipName("Hi! Next up, Squats.")}.mp3`);
    await page.waitForTimeout(300); // long enough for a failed clip to fall back to speech
    expect(await spoken(page)).toEqual([]); // the clip played, not the tablet's voice

    await page.reload();
    await expect(voice).toHaveValue("natural:emma");
  });

  test("picking the tablet default sticks even when natural voices exist", async ({ page }) => {
    await fakeVoices(page);
    await naturalVoices(page);
    await page.goto("/");
    const voice = page.getByLabel("Voice", { exact: true });
    await expect(voice).toHaveValue("natural:heart");
    await voice.selectOption({ label: "Tablet default" });
    await page.reload();
    await expect(voice.locator("option")).toHaveCount(5);
    await expect(voice).toHaveValue("");
  });

  test("the workout plays clips, and falls back to the tablet's voice for a missing one", async ({ page }) => {
    await fakeVoices(page);
    const clips = await naturalVoices(page, { missing: ["Warm up"] });
    await page.clock.install();
    await page.goto("/");
    await expect(page.getByLabel("Voice", { exact: true })).toHaveValue("natural:heart");
    await page.getByRole("button", { name: "Start" }).click();
    // Start fetches the routine's clips up front, so nothing waits on the network mid-workout.
    await expect.poll(() => clips.length).toBeGreaterThan(20);

    await page.getByRole("button", { name: "Skip" }).click(); // to the warm up: its clip is missing
    await expect.poll(() => spoken(page)).toEqual([{ text: "Warm up", voice: null }]);

    await page.getByRole("button", { name: "Skip" }).click(); // to squats: recorded
    await expect(page.locator("#move-name")).toHaveText("Squats");
    await page.waitForTimeout(300);
    expect(await spoken(page)).toHaveLength(1);
  });

  test("no voices on the tablet: no voice picker", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByLabel("Voice", { exact: true })).toBeHidden();
  });
});

test.describe("where you feel it and good form", () => {
  async function toSquats(page: Page) {
    await open(page);
    await page.getByRole("button", { name: "Start" }).click();
    await page.getByRole("button", { name: "Skip" }).click(); // ready
    await expect(page.locator("#feel")).toBeHidden(); // warm up: nothing to feel
    await expect(page.getByRole("button", { name: "Am I doing it right?" })).toBeHidden();
    await page.getByRole("button", { name: "Skip" }).click(); // warm up
    await expect(page.locator("#move-name")).toHaveText("Squats");
  }

  test("each move names and highlights where you feel it", async ({ page }) => {
    await toSquats(page);
    await expect(page.locator("#feel")).toHaveText("Feel it most:ThighsGlutesA little:Belly");
    await expect(page.locator("#art .glow-main")).toHaveCount(1);
    await expect(page.locator("#art .glow-also")).toHaveCount(1);
  });

  test("Am I doing it right? pauses, shows the animation and tips, then resumes", async ({ page }) => {
    await toSquats(page);
    await page.clock.runFor(5_000);
    await expect(page.getByRole("timer")).toHaveText("25");

    await page.getByRole("button", { name: "Am I doing it right?" }).click();
    const dialog = page.getByRole("dialog", { name: "Squats" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("img", { name: "Squats, done right" })).toBeVisible();
    await expect(dialog.locator("animate")).not.toHaveCount(0);
    await expect(dialog.getByText("Knees point the same way as your toes")).toBeVisible();
    await expect(dialog.getByText("Avoid: Knees falling inward")).toBeVisible();

    await page.clock.runFor(20_000);
    await expect(page.getByRole("timer")).toHaveText("25"); // paused while watching

    await dialog.getByRole("button", { name: "Got it" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
    await page.clock.runFor(5_000);
    await expect(page.getByRole("timer")).toHaveText("20");
  });

  test("no form button during rests", async ({ page }) => {
    await toSquats(page);
    await page.getByRole("button", { name: "Skip" }).click();
    await expect(page.locator("#move-name")).toHaveText("Rest");
    await expect(page.getByRole("button", { name: "Am I doing it right?" })).toBeHidden();
  });

  test("tapping a move on the start screen shows how to do it", async ({ page }) => {
    await page.goto("/?routine=chair-counter");
    await page.getByRole("button", { name: "Sit-to-stand" }).click();
    const dialog = page.getByRole("dialog", { name: "Sit-to-stand" });
    await expect(dialog.getByText("Lean forward, nose over toes, then stand")).toBeVisible();
    await expect(dialog.locator("#form-feel")).toContainText("Thighs");
    await dialog.getByRole("button", { name: "Got it" }).click();
    await expect(dialog).toBeHidden();
  });

  test("reduced motion shows a still picture", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.getByRole("button", { name: "Plank" }).click();
    const dialog = page.getByRole("dialog", { name: "Plank" });
    await expect(dialog.getByRole("img", { name: "Plank, done right" })).toBeVisible();
    await expect(dialog.locator("animate")).toHaveCount(0);
  });
});

test.describe("spoken form reminders", () => {
  const SQUAT_REMINDERS = [
    "Sit back, like there's a chair behind you",
    "Knees point the same way as your toes",
    "Keep your chest up and heels down",
    "Watch out for knees falling inward",
  ];

  test("about 8 s into a move, the voice says one of its tips, also shown on screen", async ({ page }) => {
    await fakeVoices(page);
    await page.clock.install();
    await page.goto("/");
    await page.getByRole("button", { name: "Start" }).click();
    await page.getByRole("button", { name: "Skip" }).click(); // ready
    await page.getByRole("button", { name: "Skip" }).click(); // warm up
    await expect(page.locator("#move-name")).toHaveText("Squats");
    const tip = page.locator("#tip");

    await page.clock.runFor(7_000);
    await expect(tip).toBeHidden();
    await page.clock.runFor(1_500);
    await expect(tip).toBeVisible();
    const said = (await spoken(page)).at(-1)!.text;
    expect(SQUAT_REMINDERS).toContain(said);
    await expect(tip).toHaveText(said);

    // Once per move, gone in the rest, and none during rests.
    await page.clock.runFor(10_000);
    expect((await spoken(page)).filter((x) => SQUAT_REMINDERS.includes(x.text))).toHaveLength(1);
    await page.getByRole("button", { name: "Skip" }).click();
    await expect(page.locator("#move-name")).toHaveText("Rest");
    await expect(tip).toBeHidden();
    await page.clock.runFor(15_000);
    await expect(tip).toBeHidden();
  });

  test("no reminder while paused", async ({ page }) => {
    await fakeVoices(page);
    await page.clock.install();
    await page.goto("/");
    await page.getByRole("button", { name: "Start" }).click();
    await page.getByRole("button", { name: "Skip" }).click();
    await page.getByRole("button", { name: "Skip" }).click();
    await page.clock.runFor(5_000);
    await page.getByRole("button", { name: "Pause" }).click();
    await page.clock.runFor(20_000);
    await expect(page.locator("#tip")).toBeHidden();
    await page.getByRole("button", { name: "Go" }).click();
    await page.clock.runFor(3_500);
    await expect(page.locator("#tip")).toBeVisible();
  });

  test("the same move gets a different reminder next round", async ({ page }) => {
    await fakeVoices(page);
    await page.clock.install();
    await page.goto("/");
    await page.locator('label:has(input[name="rounds"][value="3"])').click();
    await page.getByRole("button", { name: "Start" }).click();
    const skip = page.getByRole("button", { name: "Skip" });
    await skip.click(); // ready
    await skip.click(); // warm up
    const tips: string[] = [];
    for (let round = 0; round < 3; round++) {
      await expect(page.locator("#move-name")).toHaveText("Squats");
      await page.clock.runFor(8_500);
      tips.push((await page.locator("#tip").textContent())!);
      // skip to the next round's squats: 7 moves + 7 rests
      for (let i = 0; i < 14; i++) await skip.click();
    }
    expect(tips[1]).not.toBe(tips[0]);
    expect(tips[2]).not.toBe(tips[1]);
  });
});

test.describe("music", () => {
  test("save a Spotify playlist per routine and open it from Play music", async ({ page }) => {
    await page.goto("/");
    const play = page.getByRole("link", { name: "Play music" });
    await expect(play).toBeHidden();

    await page.getByRole("button", { name: "Add music" }).click();
    await page.getByLabel("Spotify playlist link").fill("https://open.spotify.com/intl-de/playlist/37i9dQZF1DX76Wlfdnj7AP?si=abc123");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(play).toBeVisible();
    await expect(play).toHaveAttribute("href", "https://open.spotify.com/playlist/37i9dQZF1DX76Wlfdnj7AP");
    await expect(play).toHaveAttribute("target", "_blank");

    // The other routine has its own (none yet); both survive a reload.
    await page.locator('label:has(input[name="routine"][value="chair-counter"])').click();
    await expect(play).toBeHidden();
    await page.getByRole("button", { name: "Add music" }).click();
    await page.getByLabel("Spotify playlist link").fill("spotify:playlist:0vvXsWCC9xrXsKd4FyS8kM");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(play).toHaveAttribute("href", "https://open.spotify.com/playlist/0vvXsWCC9xrXsKd4FyS8kM");

    await page.reload();
    await expect(play).toHaveAttribute("href", "https://open.spotify.com/playlist/0vvXsWCC9xrXsKd4FyS8kM");
    await page.locator('label:has(input[name="routine"][value="kids"])').click();
    await expect(play).toHaveAttribute("href", "https://open.spotify.com/playlist/37i9dQZF1DX76Wlfdnj7AP");
  });

  test("rejects links that aren't Spotify, and can remove the playlist", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Add music" }).click();
    await page.getByLabel("Spotify playlist link").fill("https://example.com/playlist/37i9dQZF1DX76Wlfdnj7AP");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("That doesn't look like a Spotify link.", { exact: false })).toBeVisible();
    await expect(page.getByRole("link", { name: "Play music" })).toBeHidden();

    await page.getByLabel("Spotify playlist link").fill("https://open.spotify.com/album/4aawyAB9vmqN3uQ7FjRGTy");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("link", { name: "Play music" })).toBeVisible();

    await page.getByRole("button", { name: "Change" }).click();
    await page.getByRole("button", { name: "Remove" }).click();
    await expect(page.getByRole("link", { name: "Play music" })).toBeHidden();
    await expect(page.getByRole("button", { name: "Add music" })).toBeVisible();
  });
});
