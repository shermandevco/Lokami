import type { Plan, PlanExercise } from '../store'
const e = (key: string, name: string, sets: number, reps: string, rest: string, tip: string, img: string[], video: string): PlanExercise => ({ key, name, sets, reps, rest, tip, img, video })
/** Built-in template: "Mass in 12 weeks" (2 full-body days + optional third, bouldering and sauna). Images: Free Exercise DB, public domain. */
export const MASS12: Plan = {
  weeks: 12,
  week: ['A', 'C', 'climb', 'B', 'sauna', 'climb', 'rest'],
  targets: { kcal: 2800, protein: 140, gain: '+0,25 кг/тиж' },
  phases: [
    { name: 'Основа', weeks: [1, 4], scheme: '3 × 10–12, RIR 2–3, відпочинок 90 с', notes: ['Вчиш техніку та робочі ваги', 'Тиждень 1 легший: RIR 3', 'Щотижня +1 повтор або +1 кг'] },
    { name: 'Обʼєм', weeks: [5, 8], scheme: '3–4 × 8–12, RIR 1–2', notes: ['+1 підхід до перших двох вправ A і B', 'Основний ріст маси'] },
    { name: 'Сила і рельєф', weeks: [9, 11], scheme: 'Перші вправи 4 × 6–8, ізоляція 12–15', notes: ['Перші дві вправи важче, відпочинок 2–3 хв', 'Останній підхід ізоляції до RIR 0'] },
    { name: 'Розвантаження', weeks: [12, 12], scheme: 'Ті самі ваги, підходів удвічі менше', notes: ['Тіло відновлюється', 'Фінальні заміри та фото'] },
  ],
  workouts: [
    { id: 'A', title: 'Тренування A', note: 'Усе тіло', ex: [
      e('leg_press', 'Жим ногами в тренажері', 3, '8–12', '2 хв', 'Стопи на ширині плечей, до 90° в коліні, поперек притиснутий, коліна не зводити.', ['Leg_Press'], 'жим ногами техника'),
      e('db_bench', 'Жим гантелей лежачи', 3, '8–12', '2 хв', 'Лопатки зведені, гантелі до рівня грудей, лікті 45° до тіла.', ['Dumbbell_Bench_Press'], 'жим гантелей лежа техника'),
      e('lat_pulldown', 'Тяга верхнього блока до грудей', 3, '8–12', '90 с', 'Хват трохи ширше плечей, тягни ліктями вниз до верху грудей, без розгойдування.', ['Wide-Grip_Lat_Pulldown'], 'тяга верхнего блока техника'),
      { ...e('crunch', 'Скручування на прес (власна вага)', 3, '15–20', '60 с', 'Поперек притиснутий до підлоги, підіймай плечі, видих угорі. Легко — затримка 2 с або диск на груди.', ['Crunches'], 'скручивания на пресс техника'), bw: true },
      e('lateral', 'Махи гантелями в сторони', 3, '12–20', '60 с', 'Легка вага, лікті трохи зігнуті, до рівня плечей, без ривків.', ['Side_Lateral_Raise'], 'махи в стороны техника'),
      e('arms_a', 'Суперсет A1 · Згинання гантелей на біцепс', 2, '10–12', 'без відпочинку → A2', 'Суперсет: зробив підхід A1 — одразу, без паузи, підхід A2, потім 60 с відпочинку. Лікті притиснуті.', ['Dumbbell_Bicep_Curl'], 'сгибание рук с гантелями'),
      e('arms_a2', 'Суперсет A2 · Розгинання на блоці (трицепс)', 2, '10–12', '60 с → знову A1', 'Робиш одразу після A1. Лікті притиснуті до тулуба, внизу дотискай.', ['Triceps_Pushdown'], 'разгибание рук на блоке'),
    ] },
    { id: 'B', title: 'Тренування B', note: 'Усе тіло', ex: [
      e('goblet', 'Гоблет-присід з гантеллю', 3, '10–12', '2 хв', 'Гантель біля грудей, сідаєш між колінами, п’яти на підлозі, стегно паралельно або нижче.', ['Goblet_Squat'], 'гоблет присед техника'),
      e('incline', 'Жим гантелей на похилій лаві 30°', 3, '8–12', '2 хв', 'Лава 30°, не вище; гантелі до верху грудей.', ['Incline_Dumbbell_Press'], 'жим на наклонной скамье'),
      e('cable_row', 'Тяга горизонтального блока (з лямками)', 3, '10–12', '90 с', 'Корпус нерухомий, до низу живота, в кінці зведи лопатки на секунду.', ['Seated_Cable_Rows'], 'тяга горизонтального блока'),
      e('leg_curl', 'Згинання ніг лежачи', 3, '10–12', '90 с', 'Валик над п’ятами, опускай повільно 2–3 с, таз не відривай.', ['Lying_Leg_Curls'], 'сгибание ног лежа'),
      e('db_ohp', 'Жим гантелей сидячи вгору', 3, '8–12', '90 с', 'Спинка вертикально, не прогинай поперек.', ['Dumbbell_Shoulder_Press'], 'жим гантелей сидя'),
      e('arms_b', 'Суперсет B1 · Молотки', 2, '10–12', 'без відпочинку → B2', 'Суперсет: B1 — одразу B2, потім 60 с відпочинку. Долоні одна до одної.', ['Hammer_Curls'], 'молотки гантели'),
      e('arms_b2', 'Суперсет B2 · Розгинання з канатом', 2, '10–12', '60 с → знову B1', 'Робиш одразу після B1. Внизу розводь кінці каната.', ['Triceps_Pushdown_-_Rope_Attachment'], 'разгибание с канатом'),
    ] },
    { id: 'C', title: 'Тренування C', note: 'За бажанням, 45 хв', optional: true, ex: [
      e('bulgarian', 'Болгарські випади з гантелями', 3, '8–10 на ногу', '90 с', 'Задня нога на лаві, опускайся вертикально, коліно над стопою.', ['Split_Squat_with_Dumbbells'], 'болгарские выпады'),
      e('dips', 'Віджимання на брусах (або тренажер)', 3, '8–12', '90 с', 'Корпус трохи вперед, до 90° в ліктях.', ['Dips_-_Chest_Version'], 'отжимания на брусьях'),
      e('db_row', 'Тяга гантелі однією рукою', 3, '10–12', '90 с', 'Спина паралельно підлозі, тягни ліктем назад.', ['One-Arm_Dumbbell_Row'], 'тяга гантели одной рукой'),
      e('rear_fly', 'Зворотні розведення в пек-деку', 3, '15', '60 с', 'Руки трохи зігнуті, розводиш до лінії плечей.', ['Reverse_Machine_Flyes'], 'обратные разведения'),
      e('calf', 'Підйоми на носки стоячи', 3, '12–15', '60 с', 'Повна амплітуда, вгорі пауза 1 с.', ['Standing_Calf_Raises'], 'подъем на носки'),
      e('leg_raise', 'Підйом ніг у висі', 3, '10–15', '60 с', 'Без розгойдування, скручуй таз.', ['Hanging_Leg_Raise'], 'подъем ног в висе'),
    ] },
  ],
  notes: ['Подвійна прогресія: коли в усіх підходах верх діапазону — наступного разу важче (+1–2 кг гантелі, +1 плитка блок).', 'Якщо два заняття поспіль повтори падають — перевір сон і їжу, потім −10% ваги.', 'Сон 7–9 годин.'],
}

export const dayIndex = (start: string, day: string) => Math.floor((Date.parse(day + 'T12:00:00') - Date.parse(start + 'T12:00:00')) / 864e5)
/** What the plan says for a date: week number (1-based), the slot (workout id / climb / ...), and the phase. */
export function planDay(plan: Plan, start: string, day: string) {
  const i = dayIndex(start, day); if (i < 0 || i >= plan.weeks * 7) return null
  const wk = Math.floor(i / 7) + 1, slot = plan.week[i % 7] || 'rest'
  return { week: wk, slot, workout: plan.workouts.find(w => w.id === slot) || null, phase: plan.phases.find(p => wk >= p.weeks[0] && wk <= p.weeks[1]) || null }
}
/** Validate an imported plan (e.g. made by ChatGPT/Claude from the universal prompt). */
export function parsePlan(json: string): Plan {
  const p = JSON.parse(json.replace(/^```(json)?|```$/gm, '').trim()) as Plan
  if (!p || !Array.isArray(p.week) || p.week.length !== 7 || !Array.isArray(p.workouts) || !p.workouts.length) throw new Error('bad plan')
  p.weeks = Math.min(52, Math.max(1, +p.weeks || 12)); p.phases = Array.isArray(p.phases) ? p.phases : []
  p.workouts.forEach(w => { if (!w.id || !Array.isArray(w.ex)) throw new Error('bad workout'); w.ex.forEach((x, i) => { x.key = x.key || w.id + '_' + i; x.sets = +x.sets || 3 }) })
  return p
}
/** Double progression: suggestion for next time from the last logged sets. */
export function suggest(ex: PlanExercise, last?: { w: number | null; r: number | null }[]): string | null {
  if (!last?.length) return null
  const top = parseInt(ex.reps.split(/[–-]/).pop() || '', 10), w = last[0]?.w
  if (!top || w == null) return null
  return last.every(s => (s.r || 0) >= top) ? `up:${w}` : `same:${w}`
}
