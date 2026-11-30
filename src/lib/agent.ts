// In-app agent: the coach chat can change Lokami data through tools. Runs fully in the browser with the user's own key;
// every change goes through the normal store (upsert → outbox → sync), so it shows up for everyone in the space.
import { getState, upsert, home, rows, addTask, type PlanExercise, type Program, type Plan } from '../store'
import { system, getCoach, DEFAULT_MODEL, type CoachCfg } from './coach'
import { today } from './dates'
import { dayId } from './me'

export interface Change { text: string; undo?: () => void }
type Args = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

const exSchema = { type: 'object', properties: { key: { type: 'string', description: 'short latin id, e.g. "crunch"' }, name: { type: 'string' }, sets: { type: 'integer' }, reps: { type: 'string', description: 'e.g. "8–12"' }, rest: { type: 'string', description: 'e.g. "90 с"' }, tip: { type: 'string', description: 'one technique cue' }, bw: { type: 'boolean', description: 'bodyweight exercise' } }, required: ['name', 'sets', 'reps'] }
const TOOLS = [
  { name: 'get_plan', description: 'Read the active training plan: weekly schedule and workouts with exercise keys.', input_schema: { type: 'object', properties: {} } },
  { name: 'update_exercise', description: 'Change fields of one exercise in the active plan (sets, reps, rest, name, tip, bw).', input_schema: { type: 'object', properties: { workout_id: { type: 'string' }, ex_key: { type: 'string' }, changes: { ...exSchema, required: [] } }, required: ['workout_id', 'ex_key', 'changes'] } },
  { name: 'replace_exercise', description: 'Replace one exercise in the active plan with another.', input_schema: { type: 'object', properties: { workout_id: { type: 'string' }, ex_key: { type: 'string' }, exercise: exSchema }, required: ['workout_id', 'ex_key', 'exercise'] } },
  { name: 'add_exercise', description: 'Add an exercise to a workout of the active plan (at the end, or after ex_key).', input_schema: { type: 'object', properties: { workout_id: { type: 'string' }, after_key: { type: 'string' }, exercise: exSchema }, required: ['workout_id', 'exercise'] } },
  { name: 'remove_exercise', description: 'Remove an exercise from a workout of the active plan.', input_schema: { type: 'object', properties: { workout_id: { type: 'string' }, ex_key: { type: 'string' } }, required: ['workout_id', 'ex_key'] } },
  { name: 'set_weekday', description: 'Set what happens on a weekday (0=Mon … 6=Sun): a workout id, "rest", "climb", "sauna" or a short label.', input_schema: { type: 'object', properties: { weekday: { type: 'integer' }, slot: { type: 'string' } }, required: ['weekday', 'slot'] } },
  { name: 'log_sets', description: 'Record sets for an exercise of the active plan on a day.', input_schema: { type: 'object', properties: { ex_key: { type: 'string' }, workout_id: { type: 'string' }, day: { type: 'string', description: 'YYYY-MM-DD, default today' }, sets: { type: 'array', items: { type: 'object', properties: { w: { type: ['number', 'null'] }, r: { type: ['integer', 'null'] } } } } }, required: ['ex_key', 'sets'] } },
  { name: 'log_health', description: 'Save body/health numbers for a day: weight kg, water glasses, sleep hours, steps, waist/chest/arm/thigh cm.', input_schema: { type: 'object', properties: { day: { type: 'string' }, weight: { type: 'number' }, water: { type: 'number' }, sleep: { type: 'number' }, steps: { type: 'integer' }, waist: { type: 'number' }, chest: { type: 'number' }, arm: { type: 'number' }, thigh: { type: 'number' } } } },
  { name: 'add_task', description: 'Add a task in the current space.', input_schema: { type: 'object', properties: { title: { type: 'string' }, due: { type: 'string', description: 'YYYY-MM-DD' } }, required: ['title'] } },
  { name: 'add_shopping', description: 'Add an item to the shopping list of the current space.', input_schema: { type: 'object', properties: { title: { type: 'string' }, qty: { type: 'string' } }, required: ['title'] } },
  { name: 'add_event', description: 'Add an event to the planner of the current space.', input_schema: { type: 'object', properties: { title: { type: 'string' }, day: { type: 'string' }, time: { type: 'string', description: 'HH:MM' }, note: { type: 'string' } }, required: ['title', 'day'] } },
]

const active = (): Program | undefined => rows('programs', home(), getState()).find(p => p.active)
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 24) || 'ex' + Date.now().toString(36)
const mkEx = (a: Args): PlanExercise => ({ key: a.key ? slug(a.key) : slug(a.name) || 'ex' + Date.now().toString(36), name: String(a.name), sets: Number(a.sets) || 3, reps: String(a.reps || '8–12'), rest: String(a.rest || '90 с'), tip: String(a.tip || ''), img: [], ...(a.bw ? { bw: true } : {}) })

function editPlan(label: string, fn: (p: Plan) => string | void): { result: string; change?: Change } {
  const prog = active(); if (!prog) return { result: 'No active plan.' }
  const before = prog.plan, plan: Plan = JSON.parse(JSON.stringify(before))
  const err = fn(plan); if (err) return { result: 'Error: ' + err }
  upsert('programs', prog.id, { plan }, prog.space_id)
  return { result: 'Done.', change: { text: label, undo: () => upsert('programs', prog.id, { plan: before }, prog.space_id) } }
}
const findW = (p: Plan, id: string) => p.workouts.find(w => w.id === id)

function run(name: string, a: Args): { result: string; change?: Change } {
  const s = getState(), me = s.profile!.id
  switch (name) {
    case 'get_plan': { const p = active(); if (!p) return { result: 'No active plan.' }
      return { result: JSON.stringify({ title: p.title, start: p.start, weeks: p.plan.weeks, week: p.plan.week, workouts: p.plan.workouts.map(w => ({ id: w.id, title: w.title, ex: w.ex.map(e => ({ key: e.key, name: e.name, sets: e.sets, reps: e.reps, rest: e.rest, bw: e.bw })) })) }) } }
    case 'update_exercise': return editPlan(`✏️ ${a.ex_key}`, p => { const w = findW(p, a.workout_id), e = w?.ex.find(x => x.key === a.ex_key); if (!e) return 'exercise not found'; const c = a.changes || {}
      for (const k of ['name', 'reps', 'rest', 'tip'] as const) if (c[k] != null) e[k] = String(c[k]); if (c.sets != null) e.sets = Number(c.sets); if (c.bw != null) e.bw = !!c.bw })
    case 'replace_exercise': return editPlan(`🔄 ${a.ex_key} → ${a.exercise?.name}`, p => { const w = findW(p, a.workout_id), i = w?.ex.findIndex(x => x.key === a.ex_key) ?? -1; if (!w || i < 0) return 'exercise not found'; w.ex[i] = mkEx(a.exercise) })
    case 'add_exercise': return editPlan(`➕ ${a.exercise?.name}`, p => { const w = findW(p, a.workout_id); if (!w) return 'workout not found'; const e = mkEx(a.exercise); if (w.ex.some(x => x.key === e.key)) e.key += '_2'; const i = a.after_key ? w.ex.findIndex(x => x.key === a.after_key) : -1; i >= 0 ? w.ex.splice(i + 1, 0, e) : w.ex.push(e) })
    case 'remove_exercise': return editPlan(`➖ ${a.ex_key}`, p => { const w = findW(p, a.workout_id); if (!w || !w.ex.some(x => x.key === a.ex_key)) return 'exercise not found'; w.ex = w.ex.filter(x => x.key !== a.ex_key) })
    case 'set_weekday': return editPlan(`📅 ${a.weekday} → ${a.slot}`, p => { const d = Number(a.weekday); if (!(d >= 0 && d < 7)) return 'weekday must be 0..6'; p.week[d] = String(a.slot) })
    case 'log_sets': { const p = active(); if (!p) return { result: 'No active plan.' }; const day = a.day || today(), id = p.id + ':' + day + ':' + a.ex_key, old = s.db.workout_logs[id]
      const wid = a.workout_id || p.plan.workouts.find(w => w.ex.some(e => e.key === a.ex_key))?.id || ''
      upsert('workout_logs', id, { program_id: p.id, day, workout: wid, ex: a.ex_key, sets: (a.sets || []).map((x: Args) => ({ w: x.w ?? null, r: x.r ?? null })), done: true, note: old?.note ?? null, deleted_at: null }, p.space_id)
      return { result: 'Saved.', change: { text: `🏋️ ${a.ex_key} ${day}`, undo: () => old ? upsert('workout_logs', id, old) : upsert('workout_logs', id, { deleted_at: new Date().toISOString() }) } } }
    case 'log_health': { const day = a.day || today(), id = dayId(me, day), old = s.db.health_logs[id], patch: Args = { day, deleted_at: null }
      for (const k of ['weight', 'water', 'sleep', 'steps', 'waist', 'chest', 'arm', 'thigh']) if (a[k] != null) patch[k] = Number(a[k])
      upsert('health_logs', id, patch, home()); return { result: 'Saved.', change: { text: `❤️ ${Object.keys(patch).filter(k => k !== 'day' && k !== 'deleted_at').join(', ')} ${day}`, undo: () => old ? upsert('health_logs', id, old) : upsert('health_logs', id, { deleted_at: new Date().toISOString() }) } } }
    case 'add_task': { const before = new Set(Object.keys(s.db.tasks)); addTask(String(a.title), a.due || null); const id = Object.keys(getState().db.tasks).find(k => !before.has(k))
      return { result: 'Added.', change: { text: '✅ ' + a.title, undo: id ? () => upsert('tasks', id, { deleted_at: new Date().toISOString() }) : undefined } } }
    case 'add_shopping': { const id = crypto.randomUUID(); upsert('shopping_items', id, { title: String(a.title), qty: a.qty || null, done: false, deleted_at: null })
      return { result: 'Added.', change: { text: '🛒 ' + a.title, undo: () => upsert('shopping_items', id, { deleted_at: new Date().toISOString() }) } } }
    case 'add_event': { const id = crypto.randomUUID(); upsert('events', id, { title: String(a.title), day: String(a.day), time: a.time || null, note: a.note || null, deleted_at: null })
      return { result: 'Added.', change: { text: `📅 ${a.title} ${a.day}${a.time ? ' ' + a.time : ''}`, undo: () => upsert('events', id, { deleted_at: new Date().toISOString() }) } } }
  }
  return { result: 'Unknown tool.' }
}

const agentSystem = () => system() + `\n\nYou can change the user's Lokami data with tools. Today is ${today()}. When the user asks to change the plan, call get_plan first to learn workout ids and exercise keys, then make the change and confirm in one short sentence what you changed. Do not change anything the user did not ask for. Reply in the user's language.`

export interface Turn { role: 'user' | 'assistant'; content: string }
/** One user message → agent loop (max 8 tool rounds). Returns the reply and the list of changes made. */
export async function agentTurn(history: Turn[], context: string, cfg: CoachCfg = getCoach()): Promise<{ reply: string; changes: Change[] }> {
  if (!cfg.key) throw new Error('no key')
  const changes: Change[] = [], sys = agentSystem() + '\n\n[context]\n' + context
  if (cfg.provider === 'claude') {
    const msgs: Args[] = history.map(m => ({ role: m.role, content: m.content }))
    for (let i = 0; i < 8; i++) {
      const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': cfg.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
        body: JSON.stringify({ model: cfg.model || DEFAULT_MODEL.claude, max_tokens: 1500, system: sys, tools: TOOLS, messages: msgs }) })
      const j = await r.json(); if (!r.ok) throw new Error(j?.error?.message || 'HTTP ' + r.status)
      msgs.push({ role: 'assistant', content: j.content })
      const uses = (j.content || []).filter((b: Args) => b.type === 'tool_use')
      if (!uses.length) return { reply: (j.content || []).filter((b: Args) => b.type === 'text').map((b: Args) => b.text).join('\n').trim(), changes }
      msgs.push({ role: 'user', content: uses.map((u: Args) => { const x = run(u.name, u.input || {}); if (x.change) changes.push(x.change); return { type: 'tool_result', tool_use_id: u.id, content: x.result } }) })
    }
    return { reply: '…', changes }
  }
  const msgs: Args[] = [{ role: 'system', content: sys }, ...history.map(m => ({ role: m.role, content: m.content }))]
  const tools = TOOLS.map(t => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.input_schema } }))
  for (let i = 0; i < 8; i++) {
    const r = await fetch('https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + cfg.key },
      body: JSON.stringify({ model: cfg.model || DEFAULT_MODEL.gpt, messages: msgs, tools }) })
    const j = await r.json(); if (!r.ok) throw new Error(j?.error?.message || 'HTTP ' + r.status)
    const m = j.choices?.[0]?.message; msgs.push(m)
    if (!m?.tool_calls?.length) return { reply: (m?.content || '').trim(), changes }
    for (const c of m.tool_calls) { let a: Args = {}; try { a = JSON.parse(c.function.arguments || '{}') } catch { /* empty */ }
      const x = run(c.function.name, a); if (x.change) changes.push(x.change); msgs.push({ role: 'tool', tool_call_id: c.id, content: x.result }) }
  }
  return { reply: '…', changes }
}
