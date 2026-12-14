// Thống kê theo ngày, dùng cho tiến độ ngày và lịch kiểu GitHub.

import { state } from '../core/store.js';
import { DOW_FULL, dateKey, fmt } from '../core/dates.js';
import { tp } from './tasks.js';
import { habitActive, habitDone, hp } from './habits.js';

export function groupTasks() {
  const m = {};
  state.tasks.forEach(t => { (m[t.date] ||= []).push(t); });
  return m;
}

// Tiến độ 1 ngày = trung bình tiến độ các việc + các thói quen có lịch hôm đó.
export function dayStats(d, byDate) {
  const dk = dateKey(d);
  const ts = byDate[dk] || [];
  const hs = state.habits.filter(h => habitActive(h, d));
  const hDone = hs.filter(h => habitDone(h, dk)).length;
  const items = ts.length + hs.length;
  const sum = ts.reduce((s, t) => s + tp(t), 0) + hs.reduce((s, h) => s + hp(h, dk), 0);
  return {
    items, pct: items ? Math.round(sum / items) : 0,
    tDone: ts.filter(t => tp(t) === 100).length, tLen: ts.length, hDone, hLen: hs.length,
  };
}

// Mức màu 0–4 của một ô lịch
export const levelOf = s => !s.items || !s.pct ? 0 : s.pct <= 25 ? 1 : s.pct <= 50 ? 2 : s.pct <= 75 ? 3 : 4;

export function statsText(d, s) {
  const head = `${DOW_FULL[d.getDay()]} ${fmt(d)}`;
  if (!s.items) return `${head}: không có việc`;
  const parts = [];
  if (s.tLen) parts.push(`${s.tDone}/${s.tLen} việc xong`);
  if (s.hLen) parts.push(`${s.hDone}/${s.hLen} thói quen`);
  return `${head}: ${s.pct}% (${parts.join(', ')})`;
}
