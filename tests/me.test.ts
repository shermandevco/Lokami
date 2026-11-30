import { describe, it, expect } from 'vitest'
import { streak, average } from '../src/lib/me'
import { addDays, weekStart } from '../src/lib/dates'
describe('personal stats', () => {
  it('counts a streak ending today or yesterday', () => {
    expect(streak(new Set(['2026-11-14', '2026-11-15', '2026-11-16']), '2026-11-16')).toBe(3)
    expect(streak(new Set(['2026-11-14', '2026-11-15']), '2026-11-16')).toBe(2)
    expect(streak(new Set(['2026-11-13']), '2026-11-16')).toBe(0)
  })
  it('averages moods within the window', () => {
    const m = (day: string, score: number) => ({ day, score }) as never
    expect(average([m('2026-11-16', 5), m('2026-11-15', 3), m('2026-09-01', 1)], 30, '2026-11-16')).toBe(4)
    expect(average([], 30, '2026-11-16')).toBe(0)
  })
  it('handles dates across months and weeks', () => {
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01')
    expect(weekStart('2026-11-16')).toBe('2026-11-16')
    expect(weekStart('2026-11-22')).toBe('2026-11-16')
  })
})
import { milestones } from '../src/lib/milestones'
import { questionFor, QUESTIONS } from '../src/lib/questions'
describe('we', () => {
  it('lists upcoming milestones in order, day 1 = start date', () => {
    const m = milestones('2026-01-01', '2026-01-01')
    expect(m[0]).toEqual({ day: '2026-04-10', kind: 'days', n: 100 })
    expect(m.find(x => x.kind === 'years')!.day).toBe('2027-01-01')
  })
  it('picks the same question for everyone in a space on a day, and a new one the next day', () => {
    const a = questionFor('abc', '2026-11-16', '2026-01-01'), b = questionFor('abc', '2026-11-17', '2026-01-01')
    expect(a).toBe(questionFor('abc', '2026-11-16', '2026-01-01')); expect(b).toBe((a + 1) % QUESTIONS); expect(a).toBeGreaterThanOrEqual(0)
  })
})
import { planDay, parsePlan, suggest, MASS12 } from '../src/lib/plans'
describe('training plan', () => {
  it('maps dates to the weekly slot, week and phase', () => {
    expect(planDay(MASS12, '2026-11-30', '2026-11-30')!.slot).toBe('A')
    expect(planDay(MASS12, '2026-11-30', '2026-12-03')!.workout!.id).toBe('B')
    const d = planDay(MASS12, '2026-11-30', '2027-01-04')!; expect(d.week).toBe(6); expect(d.phase!.name).toBe('Обʼєм')
    expect(planDay(MASS12, '2026-11-30', '2026-11-29')).toBeNull()
  })
  it('imports a plan pasted from an AI chat, with code fences', () => {
    const p = parsePlan('```json\n' + JSON.stringify({ weeks: 8, week: ['A', 'rest', 'B', 'rest', 'A', 'rest', 'rest'], workouts: [{ id: 'A', title: 'A', ex: [{ name: 'Squat', sets: 3, reps: '8-10', rest: '2m', tip: '' }] }, { id: 'B', title: 'B', ex: [] }] }) + '\n```')
    expect(p.weeks).toBe(8); expect(p.workouts[0].ex[0].key).toBe('A_0')
    expect(() => parsePlan('{"week":[]}')).toThrow()
  })
  it('suggests more weight when every set reached the top of the range', () => {
    const ex = MASS12.workouts[0].ex[1]
    expect(suggest(ex, [{ w: 16, r: 12 }, { w: 16, r: 12 }, { w: 16, r: 12 }])).toBe('up:16')
    expect(suggest(ex, [{ w: 16, r: 12 }, { w: 16, r: 10 }])).toBe('same:16')
  })
})
