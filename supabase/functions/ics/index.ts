// Private calendar feed: /functions/v1/ics?t=<token>. Workouts from the active plan + planner events of the token's owner.
// Deploy with verify_jwt = false; the long random token is the only key.
import { createClient } from 'npm:@supabase/supabase-js@2'
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
const esc = (s: string) => String(s).replace(/[\;,]/g, m => '\\' + m).replace(/\n/g, '\\n')
const d8 = (d: string) => d.replace(/-/g, '')
const add = (d: string, n: number) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10) }
Deno.serve(async req => {
  const tok = new URL(req.url).searchParams.get('t') || ''
  if (!/^[a-f0-9]{24,64}$/.test(tok)) return new Response('not found', { status: 404 })
  const { data: owner } = await db.from('calendar_tokens').select('user_id').eq('token', tok).maybeSingle()
  if (!owner) return new Response('not found', { status: 404 })
  const uid = owner.user_id
  const { data: mem } = await db.from('space_members').select('space_id').eq('user_id', uid)
  const spaces = (mem || []).map(m => m.space_id)
  const { data: prof } = await db.from('profiles').select('home').eq('id', uid).single()
  const out: string[] = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Lokami//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Lokami', 'REFRESH-INTERVAL;VALUE=DURATION:PT6H', 'X-PUBLISHED-TTL:PT6H']
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'
  const { data: progs } = await db.from('programs').select('*').eq('space_id', prof?.home).eq('active', true).is('deleted_at', null)
  for (const p of progs || []) {
    const plan = p.plan
    for (let i = 0; i < plan.weeks * 7; i++) {
      const slot = plan.week[i % 7]; const w = (plan.workouts || []).find((x: { id: string }) => x.id === slot)
      if (!w && !['climb', 'sauna'].includes(slot)) continue
      const day = add(p.start, i), title = w ? `💪 ${w.title}${w.optional ? ' (?)' : ''}` : slot === 'climb' ? '🧗 Climbing' : '🧖 Sauna'
      const desc = w ? w.ex.map((e: { name: string; sets: number; reps: string }) => `${e.name} ${e.sets}×${e.reps}`).join('\n') : ''
      out.push('BEGIN:VEVENT', `UID:${p.id}-${i}@lokami`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d8(day)}`, `DTEND;VALUE=DATE:${d8(add(day, 1))}`, `SUMMARY:${esc(title)}`, `DESCRIPTION:${esc(desc)}`, 'END:VEVENT')
    }
  }
  if (spaces.length) {
    const { data: evs } = await db.from('events').select('*').in('space_id', spaces).is('deleted_at', null).gte('day', add(new Date().toISOString().slice(0, 10), -60))
    for (const e of evs || []) {
      const lines = ['BEGIN:VEVENT', `UID:${e.id}@lokami`, `DTSTAMP:${stamp}`, `SUMMARY:${esc(e.title)}`]
      if (e.time) { const t = e.time.replace(':', ''); lines.push(`DTSTART:${d8(e.day)}T${t}00`, `DURATION:PT1H`) } else lines.push(`DTSTART;VALUE=DATE:${d8(e.day)}`, `DTEND;VALUE=DATE:${d8(add(e.day, 1))}`)
      if (e.note) lines.push(`DESCRIPTION:${esc(e.note)}`)
      out.push(...lines, 'END:VEVENT')
    }
  }
  out.push('END:VCALENDAR')
  return new Response(out.join('\r\n'), { headers: { 'content-type': 'text/calendar; charset=utf-8', 'cache-control': 'max-age=900' } })
})
