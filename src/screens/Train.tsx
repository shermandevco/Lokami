import { useMemo, useState } from 'react'
import { useStore, rows, upsert, home, go, toast, getState, type Program, type PlanExercise, type SetRec, type WorkoutLog } from '../store'
import { t } from '../lib/i18n'
import { today, addDays, fmtDay, num, weekStart } from '../lib/dates'
import { MASS12, planDay, parsePlan, suggest } from '../lib/plans'
import { getCoach, ask, askPhoto, shrink, coachUrl } from '../lib/coach'
import { linkPrompt } from '../lib/agent'
import { dayId } from '../lib/me'
import { tap } from '../lib/native'
import { Sheet } from '../ui/Sheet'
import { CalendarLink } from './Coach'
import { PLAN_PROMPT } from '../lib/prompt'

const SLOT: Record<string, [string, string]> = { climb: ['🧗', 'slot_climb'], sauna: ['🧖', 'slot_sauna'], rest: ['😴', 'slot_rest'] }
const logId = (p: string, d: string, ex: string) => p + ':' + d + ':' + ex

/** Exercise image: start and finish frames cross-fade, like in the printed plan. */
const GH = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/'
const fallback = (img: string, n: number) => (e: React.SyntheticEvent<HTMLImageElement>) => { const el = e.currentTarget; if (!el.dataset.f) { el.dataset.f = '1'; el.src = GH + img + '/' + n + '.jpg' } else el.style.visibility = 'hidden' }
const Anim = ({ img }: { img: string }) => <div className="exanim"><img src={'ex/' + img + '_0.jpg'} alt="" loading="lazy" onError={fallback(img, 0)} /><img className="b" src={'ex/' + img + '_1.jpg'} alt="" loading="lazy" onError={fallback(img, 1)} /></div>

function ExerciseCard({ prog, day, wid, ex, first }: { prog: Program; day: string; wid: string; ex: PlanExercise; first: boolean }) {
  const s = useStore(), id = logId(prog.id, day, ex.key), log = s.db.workout_logs[id]
  const last = useMemo(() => Object.values(s.db.workout_logs).filter(l => l.program_id === prog.id && l.ex === ex.key && l.day < day && l.done && !l.deleted_at).sort((a, b) => b.day.localeCompare(a.day))[0], [s.db.workout_logs, prog.id, ex.key, day])
  const init = (): SetRec[] => log?.sets?.length ? log.sets : Array.from({ length: ex.sets }, (_, i) => ({ w: last?.sets?.[i]?.w ?? last?.sets?.[0]?.w ?? null, r: null }))
  const [sets, setSets] = useState<SetRec[]>(init), [open, setOpen] = useState(!log?.done && first), [tip, setTip] = useState(false), [ai, setAi] = useState(''), [busy, setBusy] = useState(false), [big, setBig] = useState(false), [swapOpen, setSwapOpen] = useState(false)
  const swap = log?.note?.startsWith('swap:') ? log.note.slice(5) : ''
  const setSwap = (name: string) => { upsert('workout_logs', id, { program_id: prog.id, day, workout: wid, ex: ex.key, sets: log?.sets || [], done: log?.done || false, note: name ? 'swap:' + name : null, deleted_at: null }, prog.space_id); setSwapOpen(false) }
  const sug = suggest(ex, last?.sets), coach = getCoach()
  const ctx = (ss: SetRec[]) => `${prog.title}, ${t('week')} ${planDay(prog.plan, prog.start, day)?.week}. ${swap ? swap + ' (' + t('instead_of') + ' ' + ex.name + ')' : ex.name}: ${t('target_sets')} ${ex.sets}×${ex.reps}. ${t('today')}: ${ss.map(x => `${x.w ?? '?'}kg×${x.r ?? '?'}`).join(', ')}. ${last ? t('last_time') + ' (' + last.day + '): ' + last.sets.map(x => `${x.w}kg×${x.r}`).join(', ') : ''}`
  const save = async () => {
    tap(); const clean = sets.map(x => ({ w: x.w, r: x.r }))
    upsert('workout_logs', id, { program_id: prog.id, day, workout: wid, ex: ex.key, sets: clean, done: true, note: swap ? 'swap:' + swap : null, deleted_at: null }, prog.space_id); setOpen(false)
    if (coach.mode === 'key' && coach.key && coach.auto) comment(clean)
  }
  const comment = async (ss: SetRec[]) => { setBusy(true); setAi(''); try { setAi(await ask([{ role: 'user', content: ctx(ss) }])) } catch (e) { setAi('⚠️ ' + (e as Error).message) } setBusy(false) }
  const [raw, setRaw] = useState<Record<string, string>>({})
  const set = (i: number, k: 'w' | 'r', v: string) => { v = v.replace(',', '.'); if (!/^\d*\.?\d*$/.test(v)) return; setRaw({ ...raw, [k + i]: v }); const n = parseFloat(v); setSets(sets.map((x, j) => j === i ? { ...x, [k]: isNaN(n) ? null : n } : x)) }
  const val = (i: number, k: 'w' | 'r') => raw[k + i] ?? String(sets[i]?.[k] ?? '')
  return <div className={'excard' + (log?.done ? ' done' : '')}>
    <button className="exhead" onClick={() => setOpen(!open)}>
      <div className="expics" role="button" aria-label="zoom" onClick={e => { if (ex.img?.length) { e.stopPropagation(); setBig(true) } }}>{(ex.img || []).slice(0, 2).map(i => <Anim key={i} img={i} />)}{!ex.img?.length && <span style={{ fontSize: 32 }}>🏋️</span>}</div>
      <div className="grow"><b>{swap || ex.name}</b>{swap && <div className="sm mut">🔄 {t('instead_of')} {ex.name}</div>}<div className="sm mut">{ex.sets} × {ex.reps} · {ex.rest}{ex.bw && ' · 🤸 ' + t('bodyweight')}</div>
        {log?.done ? <div className="sm" style={{ fontWeight: 700 }}>✓ {log.sets.map(x => `${x.w ?? (ex.bw ? t('bw_short') : '–')}×${x.r ?? '–'}`).join('  ')}</div>
          : sug && <span className="pill" style={{ marginTop: 4, display: 'inline-block' }}>{sug.startsWith('up') ? '⬆ ' + t('go_heavier', +sug.split(':')[1]) : '↻ ' + t('same_weight', +sug.split(':')[1])}</span>}</div>
      <span className="mini-check" style={log?.done ? { background: 'var(--mint)', color: '#1d1a16' } : undefined}>✓</span>
    </button>
    {open && <div className="col" style={{ gap: 8 }}>
      {ex.bw && <p className="sm mut">🤸 {t('bw_hint')}</p>}
      {last && <p className="sm mut">{t('last_time')} · {fmtDay(last.day)}: {last.sets.map(x => `${x.w}×${x.r}`).join(', ')}</p>}
      <div className="sets">{sets.map((x, i) => <div key={i} className="setrow"><span className="num">{i + 1}</span>
        <input className="inp num" inputMode="decimal" autoComplete="off" name={"w" + i} placeholder={ex.bw ? '+' + t('kg') : t('kg')} value={val(i, 'w')} onChange={e => set(i, 'w', e.target.value)} aria-label={t('kg') + ' ' + (i + 1)} />
        <span>×</span><input className="inp num" inputMode="numeric" autoComplete="off" name={"r" + i} placeholder={t('reps')} value={val(i, 'r')} onChange={e => set(i, 'r', e.target.value)} aria-label={t('reps') + ' ' + (i + 1)} />{sets.length > 1 && <button className="btn ghost sm" aria-label={t('del_set')} onClick={() => { setRaw({}); setSets(sets.filter((_, j) => j !== i)) }}>✕</button>}</div>)}</div>
      <div className="row wrap"><button className="btn" onClick={save}>✓ {t('save')}</button>
        <button className="btn ghost sm" onClick={() => setSets([...sets, { w: sets[sets.length - 1]?.w ?? null, r: null }])}>+ {t('add_set')}</button>
        <button className="btn ghost sm" onClick={() => setTip(!tip)}>💡</button>
        <button className="btn ghost sm" onClick={() => setSwapOpen(true)}>🔄 {t('busy_swap')}</button>
        {ex.video && <a className="btn ghost sm" href={'https://www.youtube.com/results?search_query=' + encodeURIComponent(ex.video)} target="_blank" rel="noopener">▶ {t('video')}</a>}</div>
      {tip && <p className="sm">{ex.tip}</p>}
    </div>}
    {busy && <p className="coachmsg">…</p>}
    {ai && <p className="coachmsg">{coach.provider === 'claude' ? '✳️' : '🤖'} {ai}</p>}
    {log?.done && !ai && !busy && coach.mode === 'key' && coach.key && <button className="btn ghost sm" onClick={() => comment(log.sets)}>{coach.provider === 'claude' ? '✳️' : '🤖'} {t('coach_comment')}</button>}
    {swapOpen && <SwapSheet wid={wid} ex={ex} swap={swap} onPick={setSwap} onClose={() => setSwapOpen(false)} />}
    {big && <Sheet onClose={() => setBig(false)}><h2>{ex.name}</h2><div className="exbig">{(ex.img || []).slice(0, 2).map(i => <Anim key={i} img={i} />)}</div>{ex.tip && <p className="sm">{ex.tip}</p>}<button className="btn ghost" onClick={() => setBig(false)}>{t('close')}</button></Sheet>}
    {log?.done && coach.mode === 'link' && <a className="btn ghost sm" href={coachUrl(coach.provider, ctx(log.sets) + '\n' + t('coach_q_ex'))} target="_blank" rel="noopener">{coach.provider === 'claude' ? '✳️ ' + t('ask_claude') : '🤖 ' + t('ask_gpt')}</a>}
  </div>
}

function SwapSheet({ wid, ex, swap, onPick, onClose }: { wid: string; ex: PlanExercise; swap: string; onPick: (n: string) => void; onClose: () => void }) {
  const coach = getCoach(), hasKey = coach.mode === 'key' && !!coach.key
  const [alts, setAlts] = useState<string[]>([]), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [photo, setPhoto] = useState(''), [verdict, setVerdict] = useState(''), [own, setOwn] = useState('')
  const q = t('swap_q', ex.name, ex.sets + '×' + ex.reps)
  const viaChat = (photo = false) => window.open(coachUrl(coach.provider, linkPrompt(q + ` (workout_id ${wid}, ex_key ${ex.key}). ` + (photo ? t('swap_chat_photo') : t('swap_chat')))), '_blank')
  const load = async () => { setBusy(true); setErr(''); try { const r = await ask([{ role: 'user', content: q + '\n' + t('swap_fmt') }]); setAlts(r.split('\n').map(l => l.replace(/^[\s\-*•\d.)]+/, '').replace(/\*\*/g, '').trim()).filter(l => l && l.length < 70).slice(0, 4)) } catch (e) { setErr((e as Error).message) } setBusy(false) }
  const onFile = async (f?: File) => { if (!f) return; setBusy(true); setErr(''); setVerdict(''); try { const d = await shrink(f); setPhoto(d); setVerdict(await askPhoto(t('photo_q', ex.name, ex.sets + '×' + ex.reps), d)) } catch (e) { setErr((e as Error).message) } setBusy(false) }
  return <Sheet onClose={onClose}><h2>🔄 {t('busy_swap')}</h2><p className="sm mut">{ex.name} · {ex.sets}×{ex.reps}</p>
    {swap && <button className="btn ghost sm" onClick={() => onPick('')}>↩ {t('back_to')} {ex.name}</button>}
    {hasKey ? <>
      {!alts.length && <button className="btn" disabled={busy} onClick={load}>{coach.provider === 'claude' ? '✳️' : '🤖'} {t('swap_suggest')}</button>}
      {alts.map(a => <button key={a} className="btn ghost" style={{ justifyContent: 'flex-start' }} onClick={() => onPick(a)}>→ {a}</button>)}
      <label className="btn ghost">📷 {t('swap_photo')}<input type="file" accept="image/*" capture="environment" hidden onChange={e => onFile(e.target.files?.[0])} /></label>
      {photo && <img src={photo} alt="" style={{ width: '100%', borderRadius: 14 }} />}
      {verdict && <><p className="coachmsg">{coach.provider === 'claude' ? '✳️' : '🤖'} {verdict}</p>
        <div className="row"><input className="inp grow" placeholder={t('swap_name')} value={own} onChange={e => setOwn(e.target.value)} /><button className="btn" onClick={() => onPick(own.trim() || '📷 ' + t('swap_photo_name'))}>✓</button></div></>}
    </> : <>
      <button className="btn" onClick={() => viaChat()}>{coach.provider === 'claude' ? '✳️' : '🤖'} {t('swap_suggest')}</button>
      <button className="btn ghost" onClick={() => viaChat(true)}>📷 {t('swap_photo')}</button>
      <p className="sm mut">{t('swap_chat_hint', coach.provider === 'claude' ? 'Claude' : 'ChatGPT')}</p>
    </>}
    {!verdict && <div className="row"><input className="inp grow" placeholder={t('swap_name')} value={own} onChange={e => setOwn(e.target.value)} /><button className="btn ghost" disabled={!own.trim()} onClick={() => onPick(own.trim())}>✓</button></div>}
    {busy && <p className="coachmsg">…</p>}{err && <><p className="sm">⚠️ {err}</p><button className="btn ghost sm" onClick={() => viaChat(!!photo)}>↗ {t('swap_via_chat')}</button></>}
    <button className="btn ghost" onClick={onClose}>{t('close')}</button></Sheet>
}

export function Train() {
  const s = useStore(), h = home(s), progs = rows('programs', h, s).filter(p => p.active).sort((a, b) => b.edited_at.localeCompare(a.edited_at)), prog = progs[0]
  const [day, setDay] = useState(today()), [pick, setPick] = useState<string | null>(null), [imp, setImp] = useState(false), [setup, setSetup] = useState(false)
  if (!prog) return <div className="page"><div className="head"><h1>{t('train')}</h1></div>
    <div className="card col" style={{ background: 'var(--peach)', color: 'var(--on)' }}><span className="cap" style={{ color: 'inherit' }}>{t('template')}</span><h2 style={{ fontSize: 26 }}>💪 {t('mass12')}</h2><p>{t('mass12_desc')}</p>
      <button className="btn" style={{ background: '#fff' }} onClick={() => setSetup(true)}>{t('start_plan')}</button></div>
    <div className="card col"><h2>{t('own_plan')}</h2><p className="sm mut">{t('own_plan_hint')}</p>
      <div className="row wrap"><button className="btn ghost" onClick={() => { navigator.clipboard?.writeText(PLAN_PROMPT); toast(t('copied')) }}>📋 {t('copy_prompt')}</button><button className="btn ghost" onClick={() => setImp(true)}>⬇ {t('import_plan')}</button></div></div>
    {setup && <StartSheet onClose={() => setSetup(false)} />}{imp && <ImportSheet onClose={() => setImp(false)} />}
  </div>
  const pd = planDay(prog.plan, prog.start, day), total = prog.plan.weeks * 7
  const wkout = pick ? prog.plan.workouts.find(w => w.id === pick) || null : pd?.workout || null
  const logs = rows('workout_logs', h, s).filter(l => l.program_id === prog.id)
  const doneDays = new Set(logs.filter(l => l.done).map(l => l.day))
  const hl = s.db.health_logs[dayId(s.profile!.id, day)]
  return <div className="page">
    <div className="head"><div><h1>{t('train')}</h1><p className="sm mut">{prog.title}</p></div><button className="icon" aria-label={t('coach')} onClick={() => go('coach')}>{getCoach().provider === 'claude' ? '✳️' : '🤖'}</button></div>
    <div className="trainhero">
      <div className="row between"><span className="cap" style={{ color: 'inherit' }}>{pd ? `${t('week')} ${pd.week} / ${prog.plan.weeks}` : t('plan_out')}</span>{pd?.phase && <span className="pill" style={{ background: '#fff' }}>{pd.phase.name}</span>}</div>
      <div className="row between" style={{ alignItems: 'flex-end' }}><h2 style={{ fontSize: 30 }}>{day === today() ? t('today') : fmtDay(day)}: {wkout ? wkout.title : pd ? (SLOT[pd.slot]?.[0] || '🗓️') + ' ' + (SLOT[pd.slot] ? t(SLOT[pd.slot][1] as 'slot_rest') : pd.slot) : '—'}</h2></div>
      {pd?.phase && <p className="sm" style={{ fontWeight: 700 }}>{pd.phase.scheme}</p>}
      <div className="row"><button className="icon" aria-label={t('prev_day')} onClick={() => { setDay(addDays(day, -1)); setPick(null) }}>‹</button>
        {day !== today() && <button className="chip" onClick={() => { setDay(today()); setPick(null) }}>{t('go_today')}</button>}
        <button className="icon" aria-label={t('next_day')} onClick={() => { setDay(addDays(day, 1)); setPick(null) }}>›</button>
        <span className="grow" />{prog.plan.workouts.map(w => <button key={w.id} className={'chip' + ((pick || pd?.slot) === w.id ? ' on' : '')} onClick={() => setPick(w.id)}>{w.id}</button>)}</div>
    </div>
    {wkout && <Finish prog={prog} day={day} w={wkout.title} />}
    {wkout ? <div className="col">{wkout.ex.map((ex, i) => <ExerciseCard key={day + ex.key} prog={prog} day={day} wid={wkout.id} ex={ex} first={i === wkout.ex.findIndex(x => !s.db.workout_logs[logId(prog.id, day, x.key)]?.done)} />)}</div>
      : <div className="empty"><b>{pd ? SLOT[pd.slot]?.[0] || '🗓️' : '🏁'}</b>{pd ? t('slot_hint') : t('plan_out')}</div>}
    <Calendar prog={prog} doneDays={doneDays} sel={day} onPick={d => { setDay(d); setPick(null) }} />
    <Measures day={day} h={h} cur={hl} />
    {prog.plan.phases.length > 0 && <div className="col"><p className="cap">{t('phases')}</p><div className="grid">{prog.plan.phases.map(p => <div key={p.name} className="card stat" style={{ gridColumn: 'span 1' }}><span className="sm" style={{ fontWeight: 800 }}>{t('weeks_n', p.weeks[0], p.weeks[1])}</span><b style={{ fontSize: 19 }}>{p.name}</b><span className="sm">{p.scheme}</span></div>)}</div></div>}
    {prog.plan.notes?.length ? <div className="card col"><h2>{t('rules')}</h2>{prog.plan.notes.map((n, i) => <p key={i} className="sm">• {n}</p>)}</div> : null}
    <CalendarLink />
    <div className="row wrap"><button className="btn ghost sm" onClick={() => { navigator.clipboard?.writeText(PLAN_PROMPT); toast(t('copied')) }}>📋 {t('copy_prompt')}</button><button className="btn ghost sm" onClick={() => setImp(true)}>⬇ {t('import_plan')}</button>
      <button className="btn ghost sm" onClick={() => upsert('programs', prog.id, { active: false })}>{t('end_plan')}</button></div>
    <p className="sm mut">{t('progress_days', doneDays.size, Math.ceil(total / 7))}</p>
    {imp && <ImportSheet onClose={() => setImp(false)} />}
  </div>
}

function Calendar({ prog, doneDays, sel, onPick }: { prog: Program; doneDays: Set<string>; sel: string; onPick: (d: string) => void }) {
  const wd = Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(document.documentElement.lang, { weekday: 'narrow' }).format(new Date(2026, 10, 16 + i)))
  return <div className="card col"><h2>{t('plan_weeks', prog.plan.weeks)}</h2>
    <div className="tcal"><span />{wd.map((w, i) => <small key={i}>{w}</small>)}
      {Array.from({ length: prog.plan.weeks }, (_, w) => <>{<small key={'w' + w} className="num">{w + 1}</small>}{prog.plan.week.map((slot, i) => { const d = addDays(prog.start, w * 7 + i), isW = prog.plan.workouts.find(x => x.id === slot)
        return <button key={d} title={fmtDay(d) + ' · ' + slot} onClick={() => onPick(d)} className={'tc ' + (isW ? (isW.optional ? 'opt' : 'wk') : slot) + (doneDays.has(d) ? ' ok' : '') + (d === today() ? ' now' : '') + (d === sel ? ' sel' : '')}>{doneDays.has(d) ? '✓' : isW ? slot : slot === 'climb' ? '🧗' : slot === 'sauna' ? '🧖' : ''}</button> })}</>)}
    </div>
    <div className="row wrap sm mut" style={{ gap: 12 }}><span>🟥 {t('workout')}</span><span>⬜ {t('optional')}</span><span>🧗 {t('slot_climb')}</span><span>🧖 {t('slot_sauna')}</span><span>✓ {t('done')}</span></div></div>
}

const MF = ['weight', 'chest', 'waist', 'arm', 'thigh'] as const
function Measures({ day, h, cur }: { day: string; h: string; cur?: object }) {
  const s = useStore(), me = s.profile!.id, all = rows('health_logs', h, s).filter(x => x.created_by === me || x.id.startsWith(me))
  const first = (k: typeof MF[number]) => all.filter(x => x[k] != null).sort((a, b) => a.day.localeCompare(b.day))[0]?.[k] as number | undefined
  const lastV = (k: typeof MF[number]) => all.filter(x => x[k] != null).sort((a, b) => b.day.localeCompare(a.day))[0]?.[k] as number | undefined
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(MF.map(k => [k, (cur as Record<string, unknown> | undefined)?.[k] != null ? String((cur as Record<string, unknown>)[k]) : ''])))
  const save = (k: string, val: string) => { const n = val.trim() === '' ? null : parseFloat(val.replace(',', '.')); if (n !== null && !isFinite(n)) return
    upsert('health_logs', dayId(me, day), { day, [k]: n, deleted_at: null } as never, h) }
  return <div className="card col"><h2>📏 {t('measures')}</h2><p className="sm mut">{t('measures_hint')} · {fmtDay(day)}</p>
    <div className="mgrid">{MF.map(k => { const f = first(k), l = lastV(k), d = f != null && l != null ? +(l - f).toFixed(1) : null
      return <label key={k} className="label">{t(('m_' + k) as 'm_weight')}<input className="inp num" inputMode="decimal" value={v[k]} onChange={e => setV({ ...v, [k]: e.target.value })} onBlur={e => save(k, e.target.value)} />
        {d !== null && d !== 0 && <span className="sm" style={{ color: 'var(--ink)' }}>{d > 0 ? '+' : ''}{num(d)} {t('since_start')}</span>}</label> })}</div></div>
}

function StartSheet({ onClose }: { onClose: () => void }) {
  const s = useStore(), d = today(), mon = weekStart(d) === d ? d : addDays(weekStart(d), 7), [start, setStart] = useState(mon)
  return <Sheet onClose={onClose}><h2>💪 {t('mass12')}</h2><label className="label">{t('start_monday')}<input className="inp" type="date" value={start} onChange={e => setStart(e.target.value)} /></label>
    <div className="row"><button className="btn" onClick={() => { upsert('programs', crypto.randomUUID(), { title: t('mass12'), start, plan: MASS12, active: true, deleted_at: null }, home(getState())); tap(); onClose() }}>{t('start_plan')}</button><button className="btn ghost" onClick={onClose}>{t('cancel')}</button></div>
    <p className="sm mut">{s.profile?.n}, {t('plan_disclaimer')}</p></Sheet>
}
function ImportSheet({ onClose }: { onClose: () => void }) {
  const [txt, setTxt] = useState(''), [title, setTitle] = useState(''), [start, setStart] = useState(today()), [err, setErr] = useState('')
  const go2 = () => { try { const plan = parsePlan(txt); upsert('programs', crypto.randomUUID(), { title: title.trim() || t('my_plan'), start, plan, active: true, deleted_at: null }, home(getState())); onClose(); toast('✓') } catch { setErr(t('import_bad')) } }
  return <Sheet onClose={onClose}><h2>⬇ {t('import_plan')}</h2><p className="sm mut">{t('import_hint')}</p>
    <input className="inp" placeholder={t('plan_name')} value={title} onChange={e => setTitle(e.target.value)} maxLength={120} />
    <label className="label">{t('start_monday')}<input className="inp" type="date" value={start} onChange={e => setStart(e.target.value)} /></label>
    <textarea className="inp" style={{ minHeight: 160, fontFamily: 'monospace', fontSize: 12 }} placeholder='{"weeks":12,"week":["A","rest",...],"workouts":[...]}' value={txt} onChange={e => setTxt(e.target.value)} />
    {err && <p className="sm" style={{ color: 'var(--bad)' }}>{err}</p>}
    <div className="row"><button className="btn" disabled={!txt.trim()} onClick={go2}>{t('import_plan')}</button><button className="btn ghost" onClick={onClose}>{t('cancel')}</button></div></Sheet>
}
export type { WorkoutLog }

/** Finished workout summary + export to Apple Health through a one-time iOS Shortcut ("Lokami Workout"). */
function Finish({ prog, day, w }: { prog: Program; day: string; w: string }) {
  const s = useStore(), logs = rows('workout_logs', home(s), s).filter(l => l.program_id === prog.id && l.day === day && l.done)
  const [how, setHow] = useState(false)
  if (!logs.length) return null
  const times = logs.map(l => Date.parse(l.edited_at)).sort(), mins0 = Math.max(20, Math.round((times[times.length - 1] - times[0]) / 60000) + 10)
  const mins = mins0
  const tonnage = logs.reduce((a, l) => a + l.sets.reduce((b, x) => b + (x.w || 0) * (x.r || 0), 0), 0)
  const kg = (Object.values(s.db.health_logs).filter(x => x.weight).sort((a, b) => b.day.localeCompare(a.day))[0]?.weight as number) || 70
  const kcal = Math.round(5 * kg * mins / 60)                      // ~5 MET for resistance training
  const start = new Date(times[0] - 10 * 60000)
  const payload = JSON.stringify({ name: w, type: 'strength', start: start.toISOString(), minutes: mins, kcal, tonnage: Math.round(tonnage), exercises: logs.length })
  const url = 'shortcuts://run-shortcut?name=' + encodeURIComponent('Lokami Workout') + '&input=text&text=' + encodeURIComponent(payload)
  return <div className="card col" style={{ background: 'var(--mint)', color: 'var(--on)' }}>
    <div className="row between"><b style={{ fontSize: 18 }}>🏁 {w}</b><span className="pill" style={{ background: '#fff' }}>{logs.length} ✓</span></div>
    <div className="row wrap sm" style={{ fontWeight: 700, gap: 14 }}><span>⏱ ~{mins} {t('min')}</span><span>🏋️ {num(Math.round(tonnage))} {t('kg')}</span><span>🔥 ~{kcal} kcal</span></div>
    <div className="row wrap"><a className="btn" style={{ background: '#fff' }} href={url}>❤️ {t('to_apple_health')}</a><button className="btn ghost sm" onClick={() => setHow(true)}>{t('how_setup')}</button>
      <button className="btn ghost sm" onClick={() => { navigator.clipboard?.writeText(`${w} · ${fmtDay(day)}\n` + logs.map(l => `${l.ex}: ${l.sets.map(x => `${x.w}×${x.r}`).join(', ')}`).join('\n')); toast(t('copied')) }}>📋</button></div>
    {how && <Sheet onClose={() => setHow(false)}><h2>❤️ {t('to_apple_health')}</h2><p className="sm mut">{t('ah_intro')}</p>
      <ol className="col" style={{ paddingLeft: 20, margin: 0, gap: 8 }}>{(['ah_1', 'ah_2', 'ah_3', 'ah_4', 'ah_5'] as const).map(k => <li key={k} className="sm">{t(k)}</li>)}</ol>
      <p className="sm mut">{t('ah_note')}</p><button className="btn" onClick={() => setHow(false)}>{t('done')}</button></Sheet>}
  </div>
}
