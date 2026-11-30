import { useEffect, useState } from 'react'
import { useStore, upsert, home } from '../store'
import { t } from '../lib/i18n'
import { today, addDays } from '../lib/dates'
import { dayId } from '../lib/me'
import { tap } from '../lib/native'
import { Bars } from '../ui/Bars'

const K = 'lokami_sleep'
export interface SleepCfg { wake: string; goal: number; fall: number }
export const getSleep = (): SleepCfg => { try { return { wake: '07:00', goal: 8, fall: 15, ...JSON.parse(localStorage.getItem(K) || '{}') } } catch { return { wake: '07:00', goal: 8, fall: 15 } } }
const saveSleep = (c: SleepCfg) => { try { localStorage.setItem(K, JSON.stringify(c)) } catch { /* ignore */ } }
const toMin = (hm: string) => { const [h, m] = hm.split(':').map(Number); return (h || 0) * 60 + (m || 0) }
export const hm = (min: number) => { const x = ((Math.round(min) % 1440) + 1440) % 1440; return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0') }
/** Bedtime = wake − sleep goal − time to fall asleep. */
export const bedtime = (c: SleepCfg) => toMin(c.wake) - c.goal * 60 - c.fall
const dur = (min: number) => { const h = Math.floor(min / 60), m = Math.round(min % 60); return (h ? h + ' h ' : '') + m + ' min' }

/** Sleep: when to go to bed to hit the sleep goal before a fixed wake-up time, 90-min cycle options and a nightly log. */
export function Sleep() {
  const s = useStore(), me = s.profile!, h = home(s), d = today(), id = dayId(me.id, d), slept = (s.db.health_logs[id]?.sleep as number) ?? null
  const [c, setC] = useState(getSleep()), [now, setNow] = useState(new Date())
  useEffect(() => { const i = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(i) }, [])
  const upd = (p: Partial<SleepCfg>) => { const n = { ...c, ...p }; setC(n); saveSleep(n) }
  const bed = bedtime(c), nowMin = now.getHours() * 60 + now.getMinutes(), left = ((bed - nowMin) % 1440 + 1440) % 1440
  const cycles = [6, 5, 4].map(n => ({ n, at: toMin(c.wake) - n * 90 - c.fall, hrs: n * 1.5 }))
  const setSlept = (v: number) => { tap(); upsert('health_logs', id, { day: d, sleep: Math.max(0, Math.min(16, Math.round(v * 2) / 2)), deleted_at: null }, h) }
  const days = Array.from({ length: 7 }, (_, i) => addDays(d, i - 6)), vals = days.map(x => (s.db.health_logs[dayId(me.id, x)]?.sleep as number) || null)
  const logged = vals.filter((v): v is number => v != null), avg = logged.length ? logged.reduce((a, b) => a + b, 0) / logged.length : 0
  return <div className="page">
    <div className="head"><div><h1>{t('sleep_t')}</h1><p className="sm mut">🔒 {t('only_you')}</p></div></div>
    <div className="card col" style={{ alignItems: 'center', background: 'var(--lav)', color: 'var(--on)', textAlign: 'center' }}>
      <span className="k">{t('sleep_bed')}</span>
      <div className="num" style={{ fontSize: 64, fontWeight: 900, lineHeight: 1 }}>🌙 {hm(bed)}</div>
      <span className="sm" style={{ fontWeight: 700 }}>{left < 12 * 60 ? t('sleep_in', dur(left)) : t('sleep_wake_at', c.wake)}</span>
      <span className="sm">{t('sleep_math', c.wake, c.goal, c.fall)}</span>
    </div>
    <div className="card col">
      <div className="row between"><b>⏰ {t('sleep_wake')}</b><input className="inp num" type="time" value={c.wake} onChange={e => e.target.value && upd({ wake: e.target.value })} style={{ width: 130 }} aria-label={t('sleep_wake')} /></div>
      <div className="row between"><b>🎯 {t('sleep_goal')}</b><div className="row" style={{ gap: 6 }}><button className="icon" style={{ width: 38, height: 38 }} onClick={() => upd({ goal: Math.max(4, c.goal - 0.5) })}>−</button><b className="num" style={{ minWidth: 44, textAlign: 'center' }}>{c.goal} h</b><button className="icon" style={{ width: 38, height: 38 }} onClick={() => upd({ goal: Math.min(12, c.goal + 0.5) })}>+</button></div></div>
      <div className="row between"><b>😴 {t('sleep_fall')}</b><div className="row" style={{ gap: 6 }}><button className="icon" style={{ width: 38, height: 38 }} onClick={() => upd({ fall: Math.max(0, c.fall - 5) })}>−</button><b className="num" style={{ minWidth: 44, textAlign: 'center' }}>{c.fall}′</b><button className="icon" style={{ width: 38, height: 38 }} onClick={() => upd({ fall: Math.min(90, c.fall + 5) })}>+</button></div></div>
    </div>
    <div className="card col"><b>🔄 {t('sleep_cycles')}</b><p className="sm mut">{t('sleep_cycles_hint')}</p>
      <div className="row wrap">{cycles.map(x => <button key={x.n} className="chip" onClick={() => upd({ goal: x.hrs })}><b className="num">{hm(x.at)}</b> · {x.n}× = {x.hrs} h</button>)}</div></div>
    <div className="card col"><div className="row between"><b>🛏️ {t('sleep_last')}</b><div className="row" style={{ gap: 6 }}><button className="icon" style={{ width: 38, height: 38 }} onClick={() => setSlept((slept ?? c.goal) - 0.5)}>−</button><b className="num" style={{ minWidth: 52, textAlign: 'center' }}>{slept ?? '–'} h</b><button className="icon" style={{ width: 38, height: 38 }} onClick={() => setSlept((slept ?? c.goal - 0.5) + 0.5)}>+</button></div></div>
      {slept != null && <span className="sm">{slept >= c.goal ? '✅ ' + t('sleep_ok') : '⚠️ ' + t('sleep_debt', c.goal - slept)}</span>}
      <Bars values={vals} labels={days.map(x => x.slice(8))} />
      {logged.length > 0 && <span className="sm mut">{t('sleep_avg', avg.toFixed(1))}</span>}</div>
  </div>
}
