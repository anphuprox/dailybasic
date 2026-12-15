// Xử lý thao tác của người dùng: thêm, tick, bấm +, chuyển kỳ, xoá, sao lưu/khôi phục.

import { uid } from '../core/utils.js';
import { state, save, replaceAll } from '../core/store.js';
import { ui, periodFor } from '../core/ui-state.js';
import { startOfDay, addDays, dateKey, parseKey, weekKey } from '../core/dates.js';
import { pickColor } from '../domain/colors.js';
import { tp, parseTarget, BAD_TARGET } from '../domain/tasks.js';
import { goalById, deleteGoal } from '../domain/goals.js';
import { habitById, hp, hcount, habitDone, setHabit, setHabitCount } from '../domain/habits.js';
import { render } from './views.js';
import { openEditor } from './editor.js';
import { focusTask } from './pomodoro.js';

const app = document.getElementById('app');
const taskById = id => state.tasks.find(t => t.id === id);

/* ---------- Thêm mới (các form "Thêm …") ---------- */
function onSubmit(e) {
  e.preventDefault();
  const f = e.target, el = f.elements, title = el.title.value.trim();
  if (!title) return;
  const tg = el.amount ? parseTarget(el.amount.value) : null;
  if (tg === undefined) { alert(BAD_TARGET); el.amount.focus(); return; }
  const today = dateKey(new Date()), dk = dateKey(ui.cursor);

  if (f.dataset.form === 'habit') {
    const days = [...f.querySelectorAll('input[name=days]:checked')].map(i => +i.value);
    if (!days.length) { alert('Chọn ít nhất một ngày lặp lại.'); return; }
    state.habits.push({
      id: uid(), title, days, color: pickColor(state.habits), goalId: el.hgoal.value || null,
      target: tg?.target, unit: tg?.unit || '', start: dk < today ? dk : today, createdAt: Date.now(),
    });
  } else if (f.dataset.form === 'goal') {
    const level = f.dataset.level;
    state.goals.push({
      id: uid(), level, period: periodFor(level), title, parentId: el.parent?.value || null,
      done: false, createdAt: Date.now(),
    });
  } else {
    state.tasks.push({
      id: uid(), date: dk, color: pickColor(state.tasks.filter(t => t.date === dk)), title,
      priority: el.priority.value, goalId: el.goal.value || null,
      target: tg?.target, unit: tg?.unit || '', count: 0, done: false, createdAt: Date.now(),
    });
  }
  save();
  render();
  app.querySelector(`form[data-form="${f.dataset.form}"] input[name=title]`)?.focus();
}

/* ---------- Chuyển kỳ (‹ ›) ---------- */
function shift(dir) {
  const step = { day: [0, 0, 1], week: [0, 0, 7], quarter: [0, 3, 0], year: [1, 0, 0] }[ui.view];
  const [y, m, d] = step.map(v => v * dir), c = ui.cursor;
  const wholeMonths = ui.view === 'quarter' || ui.view === 'year';
  ui.cursor = new Date(c.getFullYear() + y, c.getMonth() + m, wholeMonths ? 1 : c.getDate() + d);
}

/* ---------- Các nút có data-action ---------- */
// Trả về true nếu dữ liệu đã đổi (cần lưu), false nếu chỉ đổi màn hình, null nếu không làm gì.
function handleAction(a, el, e) {
  const id = el.dataset.id;
  switch (a) {
    // Điều hướng
    case 'prev': shift(-1); return false;
    case 'next': shift(1); return false;
    case 'today': ui.cursor = startOfDay(new Date()); return false;
    case 'goto': e.preventDefault(); ui.view = el.dataset.view; return false;
    case 'open-day': ui.cursor = parseKey(el.dataset.date); ui.view = 'day'; return false;
    case 'open-quarter': ui.cursor = new Date(ui.cursor.getFullYear(), (el.dataset.q - 1) * 3, 1); ui.view = 'quarter'; return false;

    // Mục tiêu
    case 'toggle-goal': { const g = goalById(id); g.done = !g.done; return true; }
    case 'edit-goal': openEditor('goal', id); return null;
    case 'del-goal': {
      const g = goalById(id);
      if (!confirm(`Xoá mục tiêu "${g.title}"?`)) return null;
      deleteGoal(id); return true;
    }

    // Việc
    case 'toggle-task': {
      const t = taskById(id);
      t.done = !t.done;
      if (t.target) t.count = t.done ? Math.max(t.count || 0, Math.ceil(t.target)) : 0;
      else t.progress = t.done ? 100 : 0;
      return true;
    }
    case 'count-task': {
      const t = taskById(id);
      t.count = Math.max(0, (t.count || 0) + (+el.dataset.d));
      t.done = tp(t) === 100;
      return true;
    }
    case 'set-progress': {
      const t = taskById(id);
      let v = +el.dataset.v;
      if (tp(t) === v) v -= 10; // bấm lại nấc cuối để lùi 1 nấc (về 0 được)
      t.progress = v; t.done = v === 100;
      return true;
    }
    case 'focus-task': focusTask(id); return null;
    case 'edit-task': openEditor('task', id); return null;
    case 'del-task': state.tasks = state.tasks.filter(t => t.id !== id); return true;
    case 'carry': {
      const c = ui.cursor, prev = dateKey(addDays(c, -1)), cur = dateKey(c);
      const sameWeek = weekKey(addDays(c, -1)) === weekKey(c);
      state.tasks.forEach(t => { if (t.date === prev && !t.done) { t.date = cur; if (!sameWeek) t.goalId = null; } });
      return true;
    }

    // Thói quen
    case 'toggle-habit': {
      const h = habitById(id), dk = el.dataset.date;
      if (h.target) setHabitCount(h, dk, habitDone(h, dk) ? 0 : Math.ceil(h.target));
      else setHabit(id, dk, habitDone(h, dk) ? 0 : 100);
      return true;
    }
    case 'count-habit': {
      const h = habitById(id), dk = el.dataset.date;
      setHabitCount(h, dk, Math.max(0, hcount(h, dk) + (+el.dataset.d)));
      return true;
    }
    case 'set-habit-progress': {
      const h = habitById(id), dk = el.dataset.date;
      let v = +el.dataset.v;
      if (hp(h, dk) === v) v -= 10;
      setHabit(id, dk, v);
      return true;
    }
    case 'edit-habit': openEditor('habit', id); return null;
    case 'del-habit': {
      const h = habitById(id);
      if (!confirm(`Xoá thói quen "${h.title}" cùng toàn bộ lịch sử?`)) return null;
      state.habits = state.habits.filter(x => x.id !== id);
      Object.keys(state.habitLog).forEach(k => { if (k.startsWith(id + '|')) delete state.habitLog[k]; });
      return true;
    }
    default: return null;
  }
}

function onClick(e) {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const changed = handleAction(el.dataset.action, el, e);
  if (changed === null) return;
  if (changed) save();
  render();
}

// Ghi chú: lưu theo từng phím gõ
function onInput(e) {
  const k = e.target.dataset.note;
  if (!k) return;
  const v = e.target.value;
  if (v.trim()) state.notes[k] = v; else delete state.notes[k];
  save();
}

/* ---------- Sao lưu / khôi phục ---------- */
function exportData() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }));
  a.download = `dailybasic-${dateKey(new Date())}.json`;
  a.click();
}
async function importData(e) {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!Array.isArray(data.goals) || !Array.isArray(data.tasks)) throw new Error('sai định dạng');
    if (confirm('Thay toàn bộ dữ liệu hiện tại bằng file sao lưu này?')) { replaceAll(data); render(); }
  } catch {
    alert('File này không phải bản sao lưu của DailyBasic.');
  }
  e.target.value = '';
}

export function bindActions() {
  document.getElementById('tabs').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    ui.view = b.dataset.view;
    render();
  });
  app.addEventListener('submit', onSubmit);
  app.addEventListener('click', onClick);
  app.addEventListener('input', onInput);
  document.getElementById('exportBtn').addEventListener('click', exportData);
  document.getElementById('importFile').addEventListener('change', importData);
}
