// The routines the app can run. To add one: write a Routine below and add it to ROUTINES.
// Drawings are the inner SVG of a 160x92 viewBox. Classes: floor, wall, prop (furniture),
// accent (orange marks), thick (with accent: dumbbells).

export interface Move {
  id: string;
  name: string;
  cue: string;
  /** SVG markup inside <svg viewBox="0 0 160 92">. */
  art: string;
  /** One side, then the other: the app says "Switch sides" halfway through. */
  switchHalfway?: boolean;
  /** Where you feel it, drawn as colored glows under the figure. */
  feel?: Feel;
  /** "Am I doing it right?": a looping animation of good form, plus tips. */
  form?: Form;
}

/**
 * Good form, animated between two poses. Each part's `a` and `b` must use the same
 * commands in the same order (SVG can only tween matching paths).
 */
export interface Form {
  /** Static markup behind the figure: floor, chair, counter, wall. */
  scene: string;
  /** Head center in pose a and pose b. */
  head: [[number, number], [number, number]];
  parts: { a: string; b: string; cls?: string }[];
  tips: string[];
  avoid?: string[];
}

export interface Feel {
  /** Felt most: named on screen and glowing orange-red. */
  main: string[];
  /** Felt a little: named on screen and glowing yellow. */
  also?: string[];
  /** SVG path data for the glows, on the same 160x92 grid as the art. */
  glow: { main: string; also?: string };
}

/** The drawing with its muscle glows underneath. */
export function drawing(move: Move): string {
  const g = move.feel?.glow;
  if (!g) return move.art;
  return (
    (g.also ? `<path class="glow-also" d="${g.also}"/>` : "") +
    `<path class="glow-main" d="${g.main}"/>` +
    move.art
  );
}

export interface Routine {
  id: string;
  name: string;
  tagline: string;
  equipment?: string;
  moves: Move[];
  warmUp: Move;
  coolDown: Move;
  rest: Move;
  warmUpSeconds: number;
  coolDownSeconds: number;
  restSeconds: number;
  /** The rest after the last move of a round (except the last round). */
  roundRestSeconds: number;
  workOptions: number[];
  defaultWork: number;
  roundsOptions: number[];
  defaultRounds: number;
  /** Main color and the soft tint behind work phases. */
  theme: { accent: string; soft: string };
}

const floor = (x1: number, x2: number) =>
  `<line class="floor" x1="${x1}" y1="88" x2="${x2}" y2="88"/>`;
const chair = (x1: number, x2: number, back = true) =>
  `<path class="prop" d="M${x1} 58 L${x2} 58 ${back ? `M${x1} 58 L${x1} 24 ` : ""}M${x1 + 2} 58 L${x1 + 2} 86 M${x2 - 2} 58 L${x2 - 2} 86"/>`;
const counterLeft = `<path class="prop" d="M16 46 L52 46 M52 46 L52 88"/>`;
const upArrow = (x: number, y1: number, y2: number) =>
  `<path class="accent" d="M${x} ${y1} L${x} ${y2} M${x - 7} ${y2 + 7} L${x} ${y2} L${x + 7} ${y2 + 7}"/>`;

const standingRest: Move = {
  id: "rest",
  name: "Rest",
  cue: "Shake it out and get some water.",
  art: `${floor(30, 130)}<circle cx="80" cy="16" r="8"/><path d="M80 24 L80 56 M80 56 L70 86 M80 56 L90 86 M80 32 L68 52 M80 32 L92 52"/>`,
};

export const KIDS: Routine = {
  id: "kids",
  name: "My Strength Circuit",
  tagline: "No equipment. Just you and some floor space.",
  warmUpSeconds: 120,
  coolDownSeconds: 60,
  restSeconds: 20,
  roundRestSeconds: 60,
  workOptions: [30, 40],
  defaultWork: 30,
  roundsOptions: [1, 2, 3],
  defaultRounds: 2,
  theme: { accent: "#0e7c7b", soft: "#eef6f6" },
  rest: standingRest,
  warmUp: {
    id: "warm-up",
    name: "Warm up",
    cue: "Jumping jacks, high knees and arm circles.",
    art: `${floor(30, 130)}<circle cx="80" cy="16" r="8"/><path d="M80 24 L80 54 M80 54 L62 86 M80 54 L98 86 M80 30 L60 8 M80 30 L100 8"/>`,
  },
  coolDown: {
    id: "cool-down",
    name: "Cool down",
    cue: "Sit, reach for your toes and breathe slowly.",
    art: `${floor(20, 144)}<circle cx="90" cy="50" r="8"/><path d="M58 84 L132 84 M58 84 L82 58 M80 62 L120 76"/>`,
  },
  moves: [
    {
      id: "squats",
      name: "Squats",
      cue: "Sit back like there's a chair behind you. Chest up!",
      art: `${floor(30, 130)}<circle cx="72" cy="20" r="8"/><path d="M71 28 L62 58 M62 58 L86 60 L84 86 L94 86 M69 38 L100 40"/>`,
      feel: { main: ["Thighs", "Glutes"], also: ["Belly"], glow: { main: "M62 58 L86 60 M59 58 L63 61", also: "M70 31 L63 55" } },
      form: {
        scene: floor(30, 130),
        head: [[80, 14], [72, 20]],
        parts: [{ a: "M80 22 L80 52 M80 52 L82 70 L80 86 L90 86 M80 30 L84 50", b: "M71 28 L62 58 M62 58 L86 60 L84 86 L94 86 M69 38 L100 40" }],
        tips: ["Sit back, like there's a chair behind you", "Knees point the same way as your toes", "Keep your chest up and heels down"],
        avoid: ["Knees falling inward"],
      },
    },
    {
      id: "wall-push-ups",
      name: "Wall push-ups",
      cue: "Hands on the wall, body straight like a board.",
      art: `${floor(20, 124)}<line class="wall" x1="124" y1="6" x2="124" y2="88"/><circle cx="100" cy="26" r="8"/><path d="M94 33 L46 86 M90 38 L106 52 L122 40"/>`,
      feel: { main: ["Chest", "Arms"], also: ["Belly"], glow: { main: "M90 38 L106 52 L122 40 M90 39 L85 46", also: "M84 45 L62 68" } },
      form: {
        scene: `${floor(20, 124)}<line class="wall" x1="124" y1="6" x2="124" y2="88"/>`,
        head: [[90, 32], [100, 26]],
        parts: [{ a: "M84 39 L46 86 M80 44 L101 42 L122 40", b: "M94 33 L46 86 M90 38 L106 52 L122 40" }],
        tips: ["Body straight like a board, head to heels", "Bend your elbows and bring your chest to the wall", "Push back to straight arms"],
        avoid: ["Bottom sticking out or hips sagging"],
      },
    },
    {
      id: "glute-bridges",
      name: "Glute bridges",
      cue: "On your back, knees bent. Squeeze and lift your hips.",
      art: `${floor(14, 140)}<circle cx="28" cy="76" r="8"/><path d="M37 78 L82 56 L106 50 L114 86 M40 82 L72 85"/>`,
      feel: { main: ["Glutes"], also: ["Back of thighs"], glow: { main: "M78 58 L84 55", also: "M86 55 L104 51" } },
      form: {
        scene: floor(14, 140),
        head: [[28, 76], [28, 76]],
        parts: [{ a: "M37 78 L80 82 L102 58 L114 86 M40 82 L72 85", b: "M37 78 L82 56 L106 50 L114 86 M40 82 L72 85" }],
        tips: ["Push through your heels", "Squeeze your bottom at the top", "Lower slowly"],
        avoid: ["Arching your lower back"],
      },
    },
    {
      id: "bear-crawl",
      name: "Bear crawl",
      cue: "Hands and feet down, knees just off the floor. 4 steps forward, 4 back.",
      art: `${floor(20, 140)}<circle cx="46" cy="44" r="8"/><path d="M56 50 L104 50 M58 51 L56 86 M104 50 L94 74 L120 86"/><path class="accent" d="M58 18 L104 18 M96 11 L104 18 L96 25 M66 11 L58 18 L66 25"/>`,
      feel: { main: ["Shoulders", "Belly"], also: ["Thighs"], glow: { main: "M58 52 L56 84 M62 50 L100 50", also: "M104 51 L95 72" } },
      form: {
        scene: `${floor(20, 140)}<path class="accent" d="M58 18 L104 18 M96 11 L104 18 L96 25 M66 11 L58 18 L66 25"/>`,
        head: [[46, 44], [40, 44]],
        parts: [{ a: "M56 50 L104 50 M58 51 L56 86 M104 50 L94 74 L120 86", b: "M50 50 L98 50 M52 51 L44 86 M98 50 L90 74 L112 86" }],
        tips: ["Knees just off the floor", "Back flat like a table", "Small steps, hands and feet"],
        avoid: ["Bottom up in the air"],
      },
    },
    {
      id: "plank",
      name: "Plank",
      cue: "Body straight from head to heels. Hold it!",
      art: `${floor(14, 146)}<circle cx="30" cy="54" r="8"/><path d="M40 60 L132 80 L134 86 M44 62 L44 86 L64 86"/>`,
      feel: { main: ["Belly"], also: ["Shoulders"], glow: { main: "M48 62 L96 72", also: "M44 64 L44 84" } },
      form: {
        scene: floor(14, 146),
        head: [[30, 54], [30, 53]],
        parts: [{ a: "M40 60 L132 80 L134 86 M44 62 L44 86 L64 86", b: "M40 59 L132 80 L134 86 M44 61 L44 86 L64 86" }],
        tips: ["One straight line, head to heels", "Squeeze your belly and bottom", "Keep breathing"],
        avoid: ["Hips drooping or poking up"],
      },
    },
    {
      id: "lunges",
      name: "Step-back lunges",
      cue: "Step one foot back and bend both knees. Switch legs.",
      art: `${floor(30, 130)}<circle cx="80" cy="14" r="8"/><path d="M80 22 L80 54 M80 54 L100 64 L100 86 M80 54 L66 80 L48 84 M80 30 L92 48"/>`,
      feel: { main: ["Front thigh", "Glutes"], also: ["Back leg"], glow: { main: "M80 54 L100 64 M78 55 L82 57", also: "M79 57 L67 78" } },
      form: {
        scene: floor(30, 130),
        head: [[80, 14], [80, 24]],
        parts: [{ a: "M80 22 L80 54 M80 54 L82 70 L82 86 M80 54 L78 70 L78 86 M80 30 L84 50", b: "M80 32 L80 62 M80 62 L100 66 L100 86 M80 62 L66 84 L48 86 M80 40 L92 56" }],
        tips: ["Take a big step back", "Front knee stays over your ankle", "Keep your body tall"],
        avoid: ["Front knee pushing past your toes"],
      },
    },
    {
      id: "flamingo",
      name: "Flamingo balance",
      cue: "Stand on one foot.",
      art: `${floor(30, 130)}<circle cx="80" cy="14" r="8"/><path d="M80 22 L80 54 L80 86 M80 54 L96 64 L88 78 M80 30 L56 28 M80 30 L104 28"/>`,
      feel: { main: ["Ankle and calf"], also: ["Belly"], glow: { main: "M80 66 L80 86" , also: "M80 26 L80 52" } },
      form: {
        scene: floor(30, 130),
        head: [[80, 14], [80, 14]],
        parts: [{ a: "M80 22 L80 54 L80 86 M80 54 L96 64 L88 78 M80 30 L56 28 M80 30 L104 28", b: "M80 22 L80 54 L80 86 M80 54 L96 64 L88 78 M80 30 L56 32 M80 30 L104 24" }],
        tips: ["Look at one spot in front of you", "Keep the standing knee soft", "Wobbly? Touch a wall"],
      },
      switchHalfway: true,
    },
  ],
};

export const CHAIR_COUNTER: Routine = {
  id: "chair-counter",
  name: "Chair & Counter Strength",
  tagline: "No floor work. Plenty of rest. Sit down whenever you need to.",
  equipment: "A sturdy chair (no wheels), a counter, a resistance band, light dumbbells.",
  warmUpSeconds: 180,
  coolDownSeconds: 180,
  restSeconds: 30,
  roundRestSeconds: 120,
  workOptions: [30, 40],
  defaultWork: 30,
  roundsOptions: [1, 2, 3],
  defaultRounds: 2,
  theme: { accent: "#5a3478", soft: "#f5f0fa" },
  rest: {
    id: "rest",
    name: "Rest",
    cue: "Sit down, breathe, sip some water.",
    art: `${floor(20, 140)}${chair(50, 100)}<circle cx="66" cy="16" r="8"/><path d="M66 24 L66 56 L94 56 L94 86 M66 32 L80 50"/>`,
  },
  warmUp: {
    id: "warm-up",
    name: "Warm up",
    cue: "March in place (or seated), shoulder rolls, arm circles, a few easy sit-to-stands.",
    art: `${floor(30, 130)}<circle cx="80" cy="14" r="8"/><path d="M80 22 L80 54 L80 86 M80 54 L96 62 L94 80 M80 30 L66 46 M80 30 L96 22"/>`,
  },
  coolDown: {
    id: "cool-down",
    name: "Cool down",
    cue: "Easy seated stretches: reach up, then each leg out straight. Breathe slowly.",
    art: `${floor(20, 140)}${chair(40, 90)}<circle cx="56" cy="16" r="8"/><path d="M56 24 L56 56 L84 56 L122 80 M56 30 L50 4 M56 30 L64 4"/>`,
  },
  moves: [
    {
      id: "sit-to-stand",
      name: "Sit-to-stand",
      cue: "Stand up, then sit back down slowly. Use your hands if you need to.",
      art: `${floor(20, 140)}<path class="prop" d="M40 56 L76 56 M40 56 L40 20 M42 56 L42 86 M74 56 L74 86"/><circle cx="92" cy="22" r="8"/><path d="M88 30 L76 52 L100 62 L100 86 M86 36 L100 44"/>${upArrow(124, 52, 22)}`,
      feel: { main: ["Thighs", "Glutes"], glow: { main: "M76 52 L100 62 M73 51 L78 54" } },
      form: {
        scene: `${floor(20, 140)}<path class="prop" d="M40 56 L76 56 M40 56 L40 20 M42 56 L42 86 M74 56 L74 86"/>`,
        head: [[58, 18], [88, 12]],
        parts: [{ a: "M58 26 L58 54 L84 56 L86 86 M58 32 L74 44", b: "M88 20 L86 52 L88 70 L88 86 M87 28 L98 40" }],
        tips: ["Feet flat, a little apart", "Lean forward, nose over toes, then stand", "Sit back down slowly"],
        avoid: ["Dropping into the chair"],
      },
    },
    {
      id: "counter-push-ups",
      name: "Counter push-ups",
      cue: "Hands on the counter. Lower your chest toward it, push away.",
      art: `${floor(14, 150)}<path class="prop" d="M106 48 L150 48 M108 48 L108 88"/><circle cx="100" cy="30" r="8"/><path d="M93 37 L36 86 M90 40 L108 48"/>`,
      feel: { main: ["Chest", "Arms"], also: ["Belly"], glow: { main: "M90 40 L108 48 M90 41 L85 46", also: "M84 46 L60 66" } },
      form: {
        scene: `${floor(14, 150)}<path class="prop" d="M106 48 L150 48 M108 48 L108 88"/>`,
        head: [[90, 38], [100, 30]],
        parts: [{ a: "M84 44 L36 86 M80 48 L94 50 L108 48", b: "M93 37 L36 86 M90 40 L100 54 L108 48" }],
        tips: ["Body straight, head to heels", "Lower your chest toward the counter", "Breathe out as you push away"],
        avoid: ["Hips sagging"],
      },
    },
    {
      id: "shoulder-press",
      name: "Seated shoulder press",
      cue: "Back against the chair. Press the dumbbells up, lower slowly.",
      art: `${floor(20, 140)}${chair(58, 100, false)}<circle cx="72" cy="26" r="8"/><path d="M72 34 L72 56 L100 56 L100 86 M72 40 L54 38 L54 16 M72 40 L90 38 L90 16"/><path class="accent thick" d="M47 14 L61 14 M83 14 L97 14"/>`,
      feel: { main: ["Shoulders"], also: ["Arms"], glow: { main: "M66 39 L54 38 L54 30 M78 39 L90 38 L90 30", also: "M54 28 L54 18 M90 28 L90 18" } },
      form: {
        scene: `${floor(20, 140)}${chair(58, 100, false)}`,
        head: [[72, 26], [72, 26]],
        parts: [{ a: "M72 34 L72 56 L100 56 L100 86 M72 40 L54 42 L50 28 M72 40 L90 42 L94 28", b: "M72 34 L72 56 L100 56 L100 86 M72 40 L54 38 L54 16 M72 40 L90 38 L90 16" }, { a: "M43 26 L57 26 M87 26 L101 26", b: "M47 14 L61 14 M83 14 L97 14", cls: "accent thick" }],
        tips: ["Back against the chair", "Press straight up", "Lower to ear height, slowly"],
        avoid: ["Arching your back"],
      },
    },
    {
      id: "side-leg-raises",
      name: "Side leg raises",
      cue: "Hold the counter. Lift one leg out to the side, slow and small.",
      art: `${floor(14, 146)}${counterLeft}<circle cx="82" cy="14" r="8"/><path d="M82 22 L82 54 L80 86 M82 54 L112 74 M82 30 L56 46 M82 30 L98 46"/>`,
      feel: { main: ["Outer hips"], also: ["Standing leg"], glow: { main: "M82 54 L97 64", also: "M82 58 L80 84" } },
      form: {
        scene: `${floor(14, 146)}${counterLeft}`,
        head: [[82, 14], [82, 14]],
        parts: [{ a: "M82 22 L82 54 L80 86 M82 54 L86 86 M82 30 L56 46 M82 30 L98 46", b: "M82 22 L82 54 L80 86 M82 54 L112 74 M82 30 L56 46 M82 30 L98 46" }],
        tips: ["Stand tall, hold the counter", "Lift slow and small", "Toes point forward"],
        avoid: ["Leaning over to the side"],
      },
      switchHalfway: true,
    },
    {
      id: "band-pull-aparts",
      name: "Band pull-aparts",
      cue: "Arms out, band in both hands. Pull apart, squeeze your shoulder blades.",
      art: `${floor(30, 130)}<circle cx="80" cy="14" r="8"/><path d="M80 22 L80 56 M80 56 L68 86 M80 56 L92 86 M80 32 L44 34 M80 32 L116 34"/><path class="accent" d="M44 40 Q80 46 116 40"/>`,
      feel: { main: ["Upper back", "Shoulders"], glow: { main: "M66 32 L94 32 M80 26 L80 40" } },
      form: {
        scene: floor(30, 130),
        head: [[80, 14], [80, 14]],
        parts: [{ a: "M80 22 L80 56 M80 56 L68 86 M80 56 L92 86 M80 32 L62 34 M80 32 L98 34", b: "M80 22 L80 56 M80 56 L68 86 M80 56 L92 86 M80 32 L44 34 M80 32 L116 34" }, { a: "M62 40 Q80 44 98 40", b: "M44 40 Q80 46 116 40", cls: "accent" }],
        tips: ["Arms straight, at chest height", "Squeeze your shoulder blades together", "Come back slowly"],
        avoid: ["Shrugging your shoulders up"],
      },
    },
    {
      id: "counter-kickbacks",
      name: "Counter kickbacks",
      cue: "Hold the counter. Squeeze your glute and push one leg straight back.",
      art: `${floor(14, 150)}<path class="prop" d="M108 40 L150 40 M108 40 L108 88"/><circle cx="96" cy="20" r="8"/><path d="M92 28 L80 56 L82 86 M80 56 L52 72 M90 34 L108 40"/>`,
      feel: { main: ["Glutes"], also: ["Back of thigh"], glow: { main: "M77 55 L83 58", also: "M78 58 L60 68" } },
      form: {
        scene: `${floor(14, 150)}<path class="prop" d="M108 40 L150 40 M108 40 L108 88"/>`,
        head: [[96, 20], [96, 20]],
        parts: [{ a: "M92 28 L80 56 L82 86 M80 56 L76 86 M90 34 L108 40", b: "M92 28 L80 56 L82 86 M80 56 L52 72 M90 34 L108 40" }],
        tips: ["Squeeze your bottom to move the leg", "Small and slow", "Hold the counter"],
        avoid: ["Arching your back"],
      },
      switchHalfway: true,
    },
    {
      id: "seated-march",
      name: "Seated march",
      cue: "Sit tall, hold the seat. Lift one knee, then the other. Belly tight.",
      art: `${floor(20, 140)}${chair(50, 100)}<circle cx="66" cy="16" r="8"/><path d="M66 24 L66 56 L94 56 L94 86 M66 56 L90 40 L94 64 M66 32 L60 52"/>`,
      feel: { main: ["Belly"], also: ["Front of hips"], glow: { main: "M66 34 L66 54", also: "M68 55 L88 42" } },
      form: {
        scene: `${floor(20, 140)}${chair(50, 100)}`,
        head: [[66, 16], [66, 16]],
        parts: [{ a: "M66 24 L66 56 L94 56 L94 86 M66 56 L94 56 L94 86 M66 32 L60 52", b: "M66 24 L66 56 L94 56 L94 86 M66 56 L90 40 L94 64 M66 32 L60 52" }],
        tips: ["Sit tall, away from the chair back", "Belly tight", "Lift slowly, lower slowly"],
        avoid: ["Leaning back"],
      },
    },
    {
      id: "calf-raises",
      name: "Calf raises",
      cue: "Hold the counter. Rise up onto your toes, pause, lower slowly.",
      art: `${floor(14, 146)}${counterLeft}<circle cx="84" cy="12" r="8"/><path d="M84 20 L84 52 M84 52 L80 80 L78 86 M84 52 L88 80 L90 86 M84 28 L54 46"/>${upArrow(118, 74, 44)}`,
      feel: { main: ["Calves"], glow: { main: "M81 64 L79 80 M87 64 L89 80" } },
      form: {
        scene: `${floor(14, 146)}${counterLeft}`,
        head: [[84, 16], [84, 10]],
        parts: [{ a: "M84 24 L84 56 M84 56 L80 84 L76 86 M84 56 L88 84 L92 86 M84 32 L54 46", b: "M84 18 L84 50 M84 50 L80 78 L78 86 M84 50 L88 78 L90 86 M84 26 L54 46" }],
        tips: ["Rise up slowly", "Pause at the top", "Lower slowly, all the way down"],
      },
    },
  ],
};

export const ROUTINES: Routine[] = [KIDS, CHAIR_COUNTER];

export function findRoutine(id: string | null | undefined): Routine | undefined {
  return ROUTINES.find((r) => r.id === id);
}
