// Phiên tập trung (Pomodoro) đã hoàn thành và cài đặt thời lượng.
//
// state.focusLog["<yyyy-mm-dd>|<id phiên>"] = { m: số phút, t: id việc hoặc null }
// Mỗi phiên một khoá riêng nên hai máy cùng ghi trong một ngày vẫn gộp được.

import { state } from '../core/store.js';

export const DEFAULTS = { focus: 25, short: 5, long: 15, every: 4, auto: false };
export const pomoPrefs = () => ({ ...DEFAULTS, ...(state.prefs.pomo || {}) });

export function logSession(dk, sid, minutes, taskId) {
  state.focusLog[`${dk}|${sid}`] = { m: minutes, t: taskId || null };
}
export const taskSessions = id => Object.values(state.focusLog).filter(s => s.t === id).length;

export function focusOn(dk) {
  const list = Object.entries(state.focusLog).filter(([k]) => k.startsWith(dk + '|')).map(([, s]) => s);
  return { n: list.length, mins: list.reduce((sum, s) => sum + s.m, 0) };
}
