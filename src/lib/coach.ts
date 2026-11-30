import { getLang, t } from './i18n'
/**
 * AI coach. Each person picks their own AI:
 *  - "key": their own Anthropic or OpenAI API key, kept only in this browser (never sent to Lokami servers);
 *    answers appear right inside the app after each logged set.
 *  - "link": no key — opens Claude or ChatGPT with the context already filled in, using their own subscription.
 */
export type Provider = 'claude' | 'gpt'
export interface CoachCfg { provider: Provider; mode: 'key' | 'link'; key: string; model: string; auto: boolean }
const K = 'lokami_coach'
export const DEFAULT_MODEL: Record<Provider, string> = { claude: 'claude-haiku-5-5', gpt: 'gpt-5-mini' }
export function getCoach(): CoachCfg {
  try { const c = JSON.parse(localStorage.getItem(K) || '{}'); return { provider: c.provider || 'claude', mode: c.mode || 'link', key: c.key || '', model: c.model || DEFAULT_MODEL[(c.provider || 'claude') as Provider], auto: c.auto !== false } }
  catch { return { provider: 'claude', mode: 'link', key: '', model: DEFAULT_MODEL.claude, auto: true } }
}
export function setCoach(c: CoachCfg) { try { localStorage.setItem(K, JSON.stringify(c)) } catch { /* ignore */ } }
const LANG = ['Ukrainian', 'English', 'Polish']
export const system = () => `You are the personal coach inside Lokami, a life app. You cover training, recovery, food, sleep and habits.
Reply in ${LANG[getLang()] || 'English'}. Be warm, concrete and brief: 1–3 short sentences unless asked for more.
When the person logs sets, comment on progress using double progression (when all sets hit the top of the rep range, add weight next time), effort (RIR), technique cues and recovery.
Never shame missed days. You are not a doctor: for pain, injury, dizziness or medical conditions, advise stopping and seeing a professional.`

export const coachUrl = (p: Provider, text: string) => p === 'claude' ? 'https://claude.ai/new?q=' + encodeURIComponent(system() + '\n\n' + text) : 'https://chatgpt.com/?q=' + encodeURIComponent(system() + '\n\n' + text)

/** No credits / bad key → switch the coach to link mode so the app stops calling the API, and say it plainly. */
export function apiErr(msg: string): Error {
  if (/credit|quota|billing|insufficient|invalid.*key|incorrect api key|authentication/i.test(msg)) { const c = getCoach(); setCoach({ ...c, mode: 'link' }); return new Error(t('coach_nokey')) }
  return new Error(msg)
}
export interface Msg { role: 'user' | 'assistant'; content: string }
export async function ask(messages: Msg[], cfg = getCoach()): Promise<string> {
  if (!cfg.key) throw new Error('no key')
  if (cfg.provider === 'claude') {
    const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': cfg.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model: cfg.model || DEFAULT_MODEL.claude, max_tokens: 500, system: system(), messages }) })
    const j = await r.json(); if (!r.ok) throw apiErr(j?.error?.message || 'HTTP ' + r.status)
    return (j.content || []).filter((b: { type: string }) => b.type === 'text').map((b: { text: string }) => b.text).join('\n').trim()
  }
  const r = await fetch('https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + cfg.key },
    body: JSON.stringify({ model: cfg.model || DEFAULT_MODEL.gpt, messages: [{ role: 'system', content: system() }, ...messages] }) })
  const j = await r.json(); if (!r.ok) throw apiErr(j?.error?.message || 'HTTP ' + r.status)
  return (j.choices?.[0]?.message?.content || '').trim()
}
const H = 'lokami_coach_chat'
export const loadChat = (): Msg[] => { try { return JSON.parse(localStorage.getItem(H) || '[]') } catch { return [] } }
export const saveChat = (m: Msg[]) => { try { localStorage.setItem(H, JSON.stringify(m.slice(-40))) } catch { /* ignore */ } }

/** One question with a photo (data URL, jpeg). Used for "is this machine OK instead?". */
export async function askPhoto(text: string, dataUrl: string, cfg = getCoach()): Promise<string> {
  if (!cfg.key) throw new Error('no key')
  const b64 = dataUrl.split(',')[1]
  if (cfg.provider === 'claude') {
    const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': cfg.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model: cfg.model || DEFAULT_MODEL.claude, max_tokens: 500, system: system(), messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: b64 } }, { type: 'text', text }] }] }) })
    const j = await r.json(); if (!r.ok) throw apiErr(j?.error?.message || 'HTTP ' + r.status)
    return (j.content || []).filter((b: { type: string }) => b.type === 'text').map((b: { text: string }) => b.text).join('\n').trim()
  }
  const r = await fetch('https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + cfg.key },
    body: JSON.stringify({ model: cfg.model || DEFAULT_MODEL.gpt, messages: [{ role: 'system', content: system() }, { role: 'user', content: [{ type: 'text', text }, { type: 'image_url', image_url: { url: dataUrl } }] }] }) })
  const j = await r.json(); if (!r.ok) throw apiErr(j?.error?.message || 'HTTP ' + r.status)
  return (j.choices?.[0]?.message?.content || '').trim()
}
/** Shrink a camera photo to max 1024px jpeg so it is cheap to send. */
export function shrink(file: File): Promise<string> {
  return new Promise((ok, no) => { const img = new Image(); img.onload = () => { const k = Math.min(1, 1024 / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k; c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src); ok(c.toDataURL('image/jpeg', 0.8)) }; img.onerror = no; img.src = URL.createObjectURL(file) })
}
