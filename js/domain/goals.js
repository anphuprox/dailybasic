// Mục tiêu Năm → Quý → Tuần và cách tính tiến độ.
//   - Tuần: trung bình tiến độ các việc gắn vào.
//   - Quý/năm: trung bình các mục tiêu con + tỷ lệ các thói quen gắn vào (trong kỳ của mục tiêu).

import { state } from '../core/store.js';
import { addDays, weekStart, quarterKey } from '../core/dates.js';
import { tp } from './tasks.js';
import { habitRate } from './habits.js';

export const LEVEL = {
  year:    { label: 'năm',  parent: null },
  quarter: { label: 'quý',  parent: 'year' },
  week:    { label: 'tuần', parent: 'quarter' },
};

export const goalById = id => state.goals.find(g => g.id === id);
export const goalsOf = (level, period) => state.goals.filter(g => g.level === level && g.period === period);
export const linkedHabits = g => state.habits.filter(h => h.goalId === g.id);

// Ngày đầu và ngày cuối của một kỳ
export function periodRange(level, period) {
  if (level === 'year') { const y = +period; return [new Date(y, 0, 1), new Date(y, 11, 31)]; }
  if (level === 'quarter') {
    const y = +period.slice(0, 4), q = +period.slice(-1);
    return [new Date(y, (q - 1) * 3, 1), new Date(y, q * 3, 0)];
  }
  const m = weekStart(period);
  return [m, addDays(m, 6)];
}

export function progress(g) {
  if (g.done) return 100;
  if (g.level === 'week') {
    const ts = state.tasks.filter(t => t.goalId === g.id);
    return ts.length ? Math.round(ts.reduce((s, t) => s + tp(t), 0) / ts.length) : 0;
  }
  const parts = state.goals.filter(c => c.parentId === g.id).map(progress);
  const [a, b] = periodRange(g.level, g.period);
  linkedHabits(g).forEach(h => { const r = habitRate(h, a, b); if (r.pct !== null) parts.push(r.pct); });
  return parts.length ? Math.round(parts.reduce((s, x) => s + x, 0) / parts.length) : 0;
}

export const avgProgress = list => list.length ? Math.round(list.reduce((s, g) => s + progress(g), 0) / list.length) : 0;

// Các mục tiêu cấp trên có thể làm cha cho một mục tiêu thuộc kỳ `period`
export function parentOptionsFor(level, period) {
  if (level === 'quarter') return goalsOf('year', period.slice(0, 4));
  if (level === 'week') {
    const mon = weekStart(period), sun = addDays(mon, 6);
    const qs = [...new Set([quarterKey(mon), quarterKey(sun)])];
    return state.goals.filter(g => g.level === 'quarter' && qs.includes(g.period));
  }
  return [];
}

// Xoá mục tiêu và gỡ mọi liên kết tới nó.
export function deleteGoal(id) {
  state.goals = state.goals.filter(x => x.id !== id);
  state.goals.forEach(x => { if (x.parentId === id) x.parentId = null; });
  state.tasks.forEach(t => { if (t.goalId === id) t.goalId = null; });
  state.habits.forEach(h => { if (h.goalId === id) h.goalId = null; });
}
