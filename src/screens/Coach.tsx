import { useEffect, useRef, useState } from 'react'
import { useStore, rows, home, toast } from '../store'
import { sb } from '../lib/supabase'
import { t } from '../lib/i18n'
import { today } from '../lib/dates'
import { getCoach, setCoach, coachUrl, loadChat, saveChat, DEFAULT_MODEL, type CoachCfg, type Msg } from '../lib/coach'
import { planDay } from '../lib/plans'
import { tap } from '../lib/native'
import { agentTurn, linkPrompt, parseActions, applyActions, describe, takePending, type Change, type Action } from '../lib/agent'
import { Sheet } from '../ui/Sheet'

export function Coach() {
  const s = useStore(), [cfg, setCfg] = useState<CoachCfg>(getCoach()), [chat, setChat] = useState<Msg[]>(loadChat()), [q, setQ] = useState(''), [busy, setBusy] = useState(false), [chg, setChg] = useState<Record<number, Change[]>>({}), end = useRef<HTMLDivElement>(null)
  const upd = (c: Partial<CoachCfg>) => { const n = { ...cfg, ...c }; if (c.provider && !c.model) n.model = DEFAULT_MODEL[c.provider]; setCfg(n); setCoach(n) }
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [chat.length])
  const h = home(s), prog = rows('programs', h, s).find(p => p.active), pd = prog ? planDay(prog.plan, prog.start, today()) : null
  const logs = prog ? rows('workout_logs', h, s).filter(l => l.program_id === prog.id && l.done).sort((a, b) => b.day.localeCompare(a.day)).slice(0, 12) : []
  const hl = s.db.health_logs[s.profile!.id + ':' + today()], md = s.db.moods[s.profile!.id + ':' + today()]
  const ctx = [prog && `${t('train')}: ${prog.title}, ${t('week')} ${pd?.week ?? '-'}, ${t('today')}: ${pd?.workout?.title || pd?.slot || '-'}${pd?.phase ? ', ' + pd.phase.scheme : ''}.`,
    logs.length ? t('last_time') + ': ' + logs.map(l => `${l.day} ${l.ex} ${l.sets.map(x => `${x.w}×${x.r}`).join(',')}`).join('; ') : '',
    hl ? `sleep ${hl.sleep ?? '-'}h, water ${hl.water ?? '-'}, steps ${hl.steps ?? '-'}, weight ${hl.weight ?? '-'}` : '', md ? 'mood ' + md.score + '/5' : ''].filter(Boolean).join('\n')
  const send = async (text: string) => {
    if (!text.trim()) return; tap()
    if (cfg.mode === 'link' || !cfg.key) { window.open(coachUrl(cfg.provider, linkPrompt(text)), '_blank'); setQ(''); return }
    const next: Msg[] = [...chat, { role: 'user', content: text }]; setChat(next); setQ(''); setBusy(true)
    try { const r = await agentTurn(next.slice(-20), ctx); const done = [...next, { role: 'assistant' as const, content: r.reply || '✓' }]; setChat(done); saveChat(done); if (r.changes.length) setChg({ ...chg, [done.length - 1]: r.changes }) }
    catch (e) { toast('⚠️ ' + (e as Error).message) }
    setBusy(false)
  }
  const [pend, setPend] = useState<Action[] | null>(null), [paste, setPaste] = useState(''), [applied, setApplied] = useState<Change[]>([])
  const load = (raw: string) => { try { setPend(parseActions(raw)) } catch { toast('⚠️ ' + t('do_bad')) } }
  useEffect(() => { const f = () => { const p = takePending(); if (p) load(p) }; f(); window.addEventListener('lokami-do', f); return () => window.removeEventListener('lokami-do', f) }, [])
  const apply = () => { if (!pend) return; const r = applyActions(pend); setApplied(r.changes); setPend(null); setPaste(''); toast(r.errors.length ? '⚠️ ' + r.errors.join('; ') : '✓ ' + t('do_done', r.changes.length)) }
  return <div className="page">
    {pend && <Sheet onClose={() => setPend(null)}><h2>🤖 {t('do_title')}</h2><p className="sm mut">{t('do_hint')}</p>
      <div className="col" style={{ gap: 6 }}>{pend.map((x, i) => <span key={i} className="pill" style={{ alignSelf: 'flex-start' }}>{describe(x)}</span>)}</div>
      <div className="row"><button className="btn" onClick={apply}>✓ {t('do_apply')}</button><button className="btn ghost" onClick={() => setPend(null)}>{t('cancel')}</button></div></Sheet>}
    {applied.length > 0 && <div className="card col" style={{ gap: 6 }}><b>🤖 {t('do_done', applied.length)}</b>{applied.map((c, k) => <div key={k} className="row sm" style={{ gap: 8 }}><span className="pill">{c.text}</span>{c.undo && <button className="btn ghost sm" onClick={() => { c.undo!(); setApplied(applied.filter((_, j) => j !== k)); toast('↩') }}>↩ {t('undo')}</button>}</div>)}</div>}
    <div className="head"><div><h1>{t('coach')}</h1><p className="sm mut">{t('coach_sub')}</p></div></div>
    <div className="card col">
      <div className="seg">{(['claude', 'gpt'] as const).map(p => <button key={p} className={cfg.provider === p ? 'on' : ''} onClick={() => upd({ provider: p })}>{p === 'claude' ? '✳️ Claude' : '🤖 ChatGPT'}</button>)}</div>
      <div className="seg">{(['link', 'key'] as const).map(m => <button key={m} className={cfg.mode === m ? 'on' : ''} onClick={() => upd({ mode: m })}>{t(m === 'link' ? 'coach_link' : 'coach_key')}</button>)}</div>
      {cfg.mode === 'link' ? <p className="sm mut">{t('coach_link_hint', cfg.provider === 'claude' ? 'Claude' : 'ChatGPT')}</p> : <>
        <input className="inp" type="password" autoComplete="off" placeholder={cfg.provider === 'claude' ? 'sk-ant-…' : 'sk-…'} value={cfg.key} onChange={e => upd({ key: e.target.value.trim() })} aria-label="API key" />
        <input className="inp" placeholder={t('model')} value={cfg.model} onChange={e => upd({ model: e.target.value.trim() })} aria-label={t('model')} />
        <label className="row sm" style={{ cursor: 'pointer' }}><input type="checkbox" checked={cfg.auto} onChange={e => upd({ auto: e.target.checked })} style={{ width: 20, height: 20, accentColor: 'var(--accent)' }} />{t('coach_auto')}</label>
        <p className="sm mut">🔒 {t('coach_key_hint')} <a href={cfg.provider === 'claude' ? 'https://console.anthropic.com/settings/keys' : 'https://platform.openai.com/api-keys'} target="_blank" rel="noopener">{t('get_key')}</a></p></>}
    </div>
    {cfg.mode === 'key' && cfg.key && <div className="card col" style={{ gap: 10 }}>
      {!chat.length && <p className="sm mut">{t('coach_empty')}</p>}{!chat.length && <p className="sm">🛠 {t('coach_agent')}</p>}
      {chat.map((m, i) => <div key={i} className="col" style={{ gap: 6 }}><div className={'bubble ' + m.role}>{m.content}</div>
        {chg[i]?.map((c, k) => <div key={k} className="row sm" style={{ gap: 8 }}><span className="pill">🤖 {c.text}</span>{c.undo && <button className="btn ghost sm" onClick={() => { c.undo!(); setChg({ ...chg, [i]: chg[i].filter((_, j) => j !== k) }); toast('↩') }}>↩ {t('undo')}</button>}</div>)}</div>)}{busy && <div className="bubble assistant">…</div>}<div ref={end} />
      {chat.length > 0 && <button className="btn ghost sm" onClick={() => { setChat([]); saveChat([]) }}>{t('clear')}</button>}</div>}
    <div className="chips">{(cfg.mode === 'key' && cfg.key ? ['cq_today', 'cq_swap', 'cq_shop', 'cq_progress'] as const : ['cq_today', 'cq_food', 'cq_tired', 'cq_progress'] as const).map(k => <button key={k} className="chip" onClick={() => send(t(k))}>{t(k)}</button>)}</div>
    <form className="row" onSubmit={e => { e.preventDefault(); send(q) }}><input className="inp grow" placeholder={t('coach_ph')} value={q} onChange={e => setQ(e.target.value)} /><button className="btn" disabled={!q.trim() || busy}>{cfg.mode === 'key' && cfg.key ? '➤' : '↗'}</button></form>
    {(cfg.mode === 'link' || !cfg.key) && <div className="card col" style={{ gap: 8 }}><b>📥 {t('do_paste_title')}</b><p className="sm mut">{t('do_paste_hint', cfg.provider === 'claude' ? 'Claude' : 'ChatGPT')}</p>
      <textarea className="inp" rows={3} placeholder={t('do_paste_ph')} value={paste} onChange={e => setPaste(e.target.value)} />
      <button className="btn" style={{ alignSelf: 'flex-start' }} disabled={!paste.trim()} onClick={() => load(paste)}>{t('do_check')}</button></div>}
    <CalendarLink />
  </div>
}

/** Private calendar feed (webcal) with workouts and planner events; Google/Apple calendars refresh it on their own. */
export function CalendarLink() {
  const [url, setUrl] = useState(''), [err, setErr] = useState(false)
  const get = async () => {
    let { data } = await sb.from('calendar_tokens').select('token').maybeSingle()
    if (!data) { const r = await sb.from('calendar_tokens').insert({}).select('token').single(); data = r.data }
    if (!data?.token) { setErr(true); return }
    setUrl('https://xcxhxwakkydkgihfigfo.supabase.co/functions/v1/ics?t=' + data.token)
  }
  return <div className="card col" style={{ background: 'var(--sky)', color: 'var(--on)' }}><h2>📅 {t('cal_title')}</h2><p className="sm">{t('cal_hint')}</p>
    {!url ? <button className="btn" style={{ background: '#fff', alignSelf: 'flex-start' }} onClick={get}>{t('cal_get')}</button> : <>
      <div className="row wrap"><a className="btn" style={{ background: '#fff' }} href={url.replace(/^https:/, 'webcal:')}>🍎 Apple / Outlook</a>
        <a className="btn" style={{ background: '#fff' }} href={'https://calendar.google.com/calendar/r?cid=' + encodeURIComponent(url.replace(/^https:/, 'webcal:'))} target="_blank" rel="noopener">📆 Google</a>
        <button className="btn ghost sm" onClick={() => { navigator.clipboard?.writeText(url); toast(t('copied')) }}>📋</button></div>
      <p className="sm" style={{ opacity: .8 }}>🔒 {t('cal_private')}</p></>}
    {err && <p className="sm" style={{ color: 'var(--bad)' }}>{t('cal_err')}</p>}</div>
}
