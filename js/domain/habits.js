// Thói quen: lịch lặp, tiến độ từng ngày, chuỗi ngày liên tiếp và tỷ lệ trong một kỳ.
//
// state.habitLog["<habitId>|<yyyy-mm-dd>"] lưu tiến độ của 1 ngày:
//   - số 0–100 (thanh %), true = 100% (dữ liệu cũ)
//   - {c, t} khi thói quen có mục tiêu số: c = số đã làm, t = mục tiêu lúc đó

import { state } from '../core/store.js';
import { DOW, startOfDay, addDays, dateKey, parseKey, isToday } from '../core/dates.js';

export const WD_ORDER = [1, 2, 3, 4, 5, 6, 0]; // T2 → CN
export const hk = (id, dk) => id + '|' + dk;
export const habitById = id => state.habits.find(h => h.id === id);

export const habitActive = (h, d) => h.days.includes(d.getDay()) && dateKey(d) >= h.start;

// Tiến độ (0–100) của thói quen trong ngày dk
export const hp = (h, dk) => {
  const v = state.habitLog[hk(h.id, dk)];
  if (v && typeof v === 'object') return Math.min(100, Math.round(v.c / (h.target || v.t) * 100));
  return v === true ? 100 : (+v || 0);
};
// Số đã làm trong ngày dk (thói quen có mục tiêu số)
export const hcount = (h, dk) => {
  const v = state.habitLog[hk(h.id, dk)];
  if (v && typeof v === 'object') return v.c;
  return Math.round((v === true ? 100 : (+v || 0)) / 100 * h.target);
};
export const habitDone = (h, dk) => hp(h, dk) === 100;

export function setHabit(id, dk, v) {
  const k = hk(id, dk);
  if (v > 0) state.habitLog[k] = v; else delete state.habitLog[k];
}
export function setHabitCount(h, dk, c) {
  const k = hk(h.id, dk);
  if (c > 0) state.habitLog[k] = { c, t: h.target }; else delete state.habitLog[k];
}

// Chuỗi hiện tại: số ngày có lịch liên tiếp làm đủ 100%. Hôm nay chưa tick thì chưa mất chuỗi.
export function streak(h) {
  let d = startOfDay(new Date());
  if (!habitDone(h, dateKey(d))) d = addDays(d, -1);
  let n = 0;
  for (let i = 0; i < 3660 && dateKey(d) >= h.start; i++, d = addDays(d, -1)) {
    if (!h.days.includes(d.getDay())) continue;
    if (habitDone(h, dateKey(d))) n++; else break;
  }
  return n;
}

export function daysLabel(days) {
  if (days.length === 7) return 'Mỗi ngày';
  return WD_ORDER.filter(x => days.includes(x)).map(x => DOW[x]).join(', ');
}

// Tỷ lệ hoàn thành trong [from, to], chỉ tính các ngày có lịch đã qua.
export function habitRate(h, from, to) {
  const today = startOfDay(new Date()), s = parseKey(h.start);
  const end = to > today ? today : to;
  let sched = 0, sum = 0, full = 0, run = 0, best = 0;
  for (let d = from < s ? s : new Date(from); d <= end; d = addDays(d, 1)) {
    if (!h.days.includes(d.getDay())) continue;
    const p = hp(h, dateKey(d));
    sched++; sum += p;
    if (p === 100) { full++; run++; if (run > best) best = run; } else if (!isToday(d)) run = 0;
  }
  return { sched, full, best, pct: sched ? Math.round(sum / sched) : null };
}
