/** Universal prompt: paste into Claude or ChatGPT to get a personal plan for Lokami (JSON) and, if wanted, a printable plan page in the same design. */
export const PLAN_PROMPT = `You are an experienced strength & conditioning coach and nutrition coach. Build me a personal training plan.
Talk to me in the language I write in.

STEP 1 — interview me first. Ask these in one short message, then wait for my answers:
age, sex, height, weight; goal (muscle, fat loss, strength, health, sport); training experience; how many days per week (minimum and "if I have energy"); which days; session length; equipment (gym, dumbbells only, home, bodyweight); other sports (climbing, running, football…); sauna or other recovery; injuries or pain; sleep; food habits and what I dislike; target date.

STEP 2 — write the plan in plain words: weekly layout, phases, why it works, how to progress (double progression with RIR), food targets (kcal, protein g/kg, how to adjust by weekly weight change), how to measure progress (weight weekly average, tape every 2 weeks, photos every 4 weeks). Be honest about realistic results. Mention that this is not medical advice.

STEP 3 — give the plan as ONE JSON code block for the Lokami app (Training → Import plan). Exactly this shape:
{
  "weeks": 12,
  "week": ["A","C","climb","B","sauna","climb","rest"],     // Mon..Sun: a workout id, or "climb", "sauna", "rest" or any short label
  "targets": { "kcal": 2800, "protein": 140, "gain": "+0.25 kg/week" },
  "phases": [ { "name": "Base", "weeks": [1,4], "scheme": "3 × 10–12, RIR 2–3, rest 90 s", "notes": ["…"] } ],
  "workouts": [
    { "id": "A", "title": "Workout A", "note": "Full body", "optional": false,
      "ex": [ { "key": "db_bench", "name": "Dumbbell bench press", "sets": 3, "reps": "8–12", "rest": "2 min",
               "tip": "one or two sentences of technique", "img": ["Dumbbell_Bench_Press"], "video": "dumbbell bench press technique" } ] }
  ],
  "notes": ["general rules, one sentence each"]
}
Rules for the JSON: "key" is unique and lowercase; "reps" is a range like "8–12"; "img" uses exercise folder names from the open Free Exercise DB (github.com/yuhonas/free-exercise-db, e.g. "Leg_Press", "Goblet_Squat", "Seated_Cable_Rows") or is left out; no comments inside the real JSON.

STEP 4 — only if I ask for "the page": make ONE self-contained HTML file, a printable training card in this exact design:
• Fonts: Oswald (headings, big numbers) + Golos Text (text), from Google Fonts.
• Colours: white background, iron-blue header band #173fae with white text, plate red #e0362c for workout A/B, plate blue #1f5fd1 for lower/second workout, yellow #f5c400 accents and underlines, chalk hatching for climbing days, soft grey for rest. Dark mode with CSS light-dark().
• Header band: title, one-paragraph goal, 4 key figures (days per week, kcal, protein, weekly gain), anchor links (Week, Phases, Workouts, Progression, Food, Measures).
• Inside the band: a white card with the full calendar — one row per week, 7 coloured cells (labels like "+C", "Climb", "Sauna"), phase titles between rows, a start-date input (Monday) saved in localStorage, legend below.
• Sections: how the week works + rules card; phases as 4 cards; workout cards (coloured top border) where every exercise shows a two-frame image that cross-fades (img/<Name>_0.jpg and _1.jpg from Free Exercise DB), sets × reps · rest, technique, YouTube search link; double progression explained with an example table; food section with a live calculator (kcal = weight×40, protein = weight×2 g, fat = weight×1 g, rest carbs) and a protein foods table; measures section with checkpoints table.
• Logging: under every exercise, inputs for kg × reps per set, saved in localStorage per date, with "last time" shown and a "go heavier" hint when all sets hit the top of the range.
• Responsive: on phones the calendar hides dates and labels, tables stack. Respect prefers-reduced-motion.`
