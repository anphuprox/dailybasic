// Bốn màn hình (Hôm nay, Tuần, Quý, Năm) và hàm render chung.

import { esc } from '../core/utils.js';
import { state } from '../core/store.js';
import { ui } from '../core/ui-state.js';
import {
  DOW, DOW_FULL, addDays, dateKey, mondayOf, isoWeek, weekKey, quarterOf, quarterKey, yearKey,
  fmt, fmtShort, isToday, isFuture,
} from '../core/dates.js';
import { goalsOf, avgProgress } from '../domain/goals.js';
import { habitActive, habitDone } from '../domain/habits.js';
import { groupTasks, dayStats, levelOf, statsText } from '../domain/stats.js';
import { bar, legend, navButtons, periodHead, heatmap } from './components.js';
import {
  goalSection, chainBlock, noteSection, taskItem, habitSection, habitWeekGrid, habitPeriodSection,
} from './sections.js';

const app = document.getElementById('app');
const VIEWS = { day: renderDay, week: renderWeek, quarter: renderQuarter, year: renderYear };

// Bộ chọn CSS để tìm lại một ô nhập sau khi vẽ lại
const selOf = el => el.dataset?.note ? `textarea[data-note="${el.dataset.note}"]`
  : el.form && el.name ? `form[data-form="${el.form.dataset.form}"]${el.form.dataset.level ? `[data-level="${el.form.dataset.level}"]` : ''} [name="${el.name}"]`
  : null;

// keep=true: giữ chữ đang gõ dở và vị trí con trỏ (khi dữ liệu từ thiết bị khác về)
export function render(keep = false) {
  let saved = null;
  if (keep) {
    const act = document.activeElement, inApp = act && app.contains(act);
    saved = {
      vals: [...app.querySelectorAll('form input[type=text]')].filter(i => i.value).map(i => [selOf(i), i.value]),
      focus: inApp ? selOf(act) : null, s: act?.selectionStart, e: act?.selectionEnd,
    };
    if (inApp && act.dataset.note) saved.vals.push([selOf(act), act.value]);
  }
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('active', b.dataset.view === ui.view));
  app.innerHTML = VIEWS[ui.view]();
  if (saved) {
    saved.vals.forEach(([sel, v]) => { const q = sel && app.querySelector(sel); if (q) q.value = v; });
    const f = saved.focus && app.querySelector(saved.focus);
    if (f) { f.focus(); try { f.setSelectionRange(saved.s, saved.e); } catch { /* ô không hỗ trợ chọn chữ */ } }
  }
}

/* ---------- Hôm nay ---------- */
function renderDay() {
  const c = ui.cursor, dk = dateKey(c);
  const tasks = state.tasks.filter(t => t.date === dk)
    .sort((a, b) => (a.done - b.done) || ('hml'.indexOf(a.priority[0]) - 'hml'.indexOf(b.priority[0])));
  const done = tasks.filter(t => t.done).length;
  const ds = dayStats(c, groupTasks());
  const habits = state.habits.filter(h => habitActive(h, c));
  const hDone = habits.filter(h => habitDone(h, dk)).length;
  const weekGoals = goalsOf('week', weekKey(c));
  const yesterdayLeft = state.tasks.filter(t => t.date === dateKey(addDays(c, -1)) && !t.done).length;
  const { w } = isoWeek(c), q = quarterOf(c), y = c.getFullYear();
  const today = isToday(c);

  let summary;
  if (!tasks.length && !habits.length) summary = 'Ngày còn trống. Hãy ghi ra 1 đến 3 việc quan trọng nhất.';
  else {
    const parts = [];
    if (tasks.length) parts.push(`${done}/${tasks.length} việc`);
    if (habits.length) parts.push(`${hDone}/${habits.length} thói quen`);
    summary = (done === tasks.length && hDone === habits.length)
      ? `Xong hết ${parts.join(' và ')}. Một ngày trọn vẹn.` : `Đã xong ${parts.join(' và ')}.`;
  }

  return `
  <div class="dayhead">
    <div class="leaf ${c.getDay() === 0 ? 'sun' : ''}" aria-hidden="true">
      <div class="leaf-top">Tháng ${c.getMonth() + 1}, ${y}</div>
      <div class="leaf-num">${c.getDate()}</div>
      <div class="leaf-dow">${DOW_FULL[c.getDay()]}</div>
    </div>
    <div class="dayinfo">
      <h1>${today ? 'Hôm nay' : DOW_FULL[c.getDay()]}</h1>
      <p class="sub">${fmt(c)}, tuần ${w}, quý ${q}</p>
      <p class="summary">${summary}</p>
      ${ds.items ? `<div class="dayprog"><div class="row"><span>Tiến độ ngày</span><b>${ds.pct}%</b></div><div class="progress thick"><span style="width:${ds.pct}%"></span></div></div>` : ''}
      ${navButtons(!today)}
    </div>
  </div>
  <div class="grid">
    <div>
      <section class="sheet">
        <h2>Việc cần làm${tasks.length ? `<span class="count">${done}/${tasks.length}</span>` : ''}</h2>
        <form class="add" data-form="task">
          <input type="text" name="title" placeholder="Thêm một việc…" required>
          <input type="text" name="amount" class="amount" placeholder="Mục tiêu số, vd: 20 trang" aria-label="Mục tiêu bằng số (không bắt buộc)">
          <select name="priority" aria-label="Mức ưu tiên"><option value="high">Ưu tiên cao</option><option value="med" selected>Ưu tiên vừa</option><option value="low">Ưu tiên thấp</option></select>
          <select name="goal" aria-label="Gắn mục tiêu tuần"><option value="">Gắn mục tiêu tuần…</option>${weekGoals.map(g => `<option value="${g.id}">${esc(g.title)}</option>`).join('')}</select>
          <button class="btn primary">Thêm việc</button>
        </form>
        ${tasks.length ? `<ul class="list">${tasks.map(taskItem).join('')}</ul>` : `<div class="empty">Chưa có việc nào cho ngày này.</div>`}
        ${yesterdayLeft ? `<div class="hint"><button class="btn" data-action="carry">Chuyển ${yesterdayLeft} việc chưa xong của hôm trước sang</button></div>` : ''}
      </section>
      ${habitSection(habits)}
    </div>
    <div>
      <section class="side">
        <h2>Mục tiêu đang theo đuổi</h2>
        <div class="chain">
          ${chainBlock(`Tuần ${w}`, weekGoals, 'week')}
          ${chainBlock(`Quý ${q}`, goalsOf('quarter', quarterKey(c)), 'quarter')}
          ${chainBlock(`Năm ${y}`, goalsOf('year', yearKey(c)), 'year')}
        </div>
      </section>
      ${noteSection('day:' + dk, 'Ghi chú', 'Suy nghĩ, ý tưởng, điều biết ơn hôm nay…')}
    </div>
  </div>`;
}

/* ---------- Tuần ---------- */
function renderWeek() {
  const c = ui.cursor, mon = mondayOf(c), sun = addDays(mon, 6);
  const { w } = isoWeek(c);
  const days = [...Array(7)].map((_, i) => addDays(mon, i));
  const byDate = groupTasks();
  const stats = days.map(d => dayStats(d, byDate));
  const past = stats.filter((s, i) => s.items && !isFuture(days[i]));
  const avg = past.length ? Math.round(past.reduce((a, s) => a + s.pct, 0) / past.length) : 0;
  return periodHead(`Tuần ${w}`, `${fmtShort(mon)} đến ${fmt(sun)}`) + `
  <section class="sheet"><h2>Tiến độ trong tuần${past.length ? `<span class="count">trung bình ${avg}% mỗi ngày</span>` : ''}</h2><div class="days">
    ${days.map((d, i) => { const s = stats[i], fut = isFuture(d);
      return `<button class="day ${fut ? '' : 'lv' + levelOf(s)} ${isToday(d) ? 'today' : ''} ${d.getDay() === 0 ? 'sun' : ''}" data-action="open-day" data-date="${dateKey(d)}" title="${statsText(d, s)}">
        <div class="dow">${DOW[d.getDay()]}</div><div class="num">${d.getDate()}</div>
        ${s.items ? `<div class="pc">${s.pct}%</div>${s.tLen ? `<div class="cnt">${s.tDone}/${s.tLen} việc</div>` : ''}${s.hLen ? `<div class="cnt">${s.hDone}/${s.hLen} thói quen</div>` : ''}` : `<div class="cnt">Trống</div>`}</button>`; }).join('')}
  </div><div class="hm-foot"><span>Ô càng đậm, ngày đó càng hoàn thành nhiều.</span>${legend()}</div></section>
  ${habitWeekGrid(days)}
  <div class="grid">
    <div>${goalSection('week', `Mục tiêu tuần ${w}`)}</div>
    <div>${noteSection('week:' + weekKey(c), 'Nhìn lại tuần', 'Tuần này điều gì làm tốt? Điều gì cần đổi cho tuần sau?')}</div>
  </div>`;
}

/* ---------- Quý ---------- */
function renderQuarter() {
  const c = ui.cursor, q = quarterOf(c), y = c.getFullYear();
  const from = new Date(y, (q - 1) * 3, 1), to = new Date(y, q * 3, 0);
  return periodHead(`Quý ${q}, ${y}`, `Tháng ${q * 3 - 2} đến tháng ${q * 3}`) + `
  <section class="sheet"><h2>Lịch tiến độ quý ${q}</h2>${heatmap(from, to, true)}</section>
  ${habitPeriodSection(from, to, `quý ${q}`, true)}
  <div class="grid">
    <div>${goalSection('quarter', `Mục tiêu quý ${q}`)}</div>
    <div>${noteSection('quarter:' + quarterKey(c), 'Nhìn lại quý', 'Quý này bạn đã tiến được bao xa? Bài học lớn nhất là gì?')}</div>
  </div>`;
}

/* ---------- Năm ---------- */
function renderYear() {
  const y = ui.cursor.getFullYear(), now = new Date();
  const from = new Date(y, 0, 1), to = new Date(y, 11, 31);
  const qs = [1, 2, 3, 4].map(q => { const gs = goalsOf('quarter', `${y}-Q${q}`); return { q, n: gs.length, p: avgProgress(gs) }; });
  const yt = state.tasks.filter(t => t.date.startsWith(y + '-'));
  return periodHead(`Năm ${y}`, yt.length ? `Đã hoàn thành ${yt.filter(t => t.done).length}/${yt.length} việc trong năm` : '') + `
  <section class="sheet"><h2>Lịch tiến độ năm ${y}</h2>${heatmap(from, to)}</section>
  ${habitPeriodSection(from, to, `năm ${y}`)}
  <section class="sheet"><h2>Bốn quý</h2>
    <div class="quarters">${qs.map(x => `<button class="quarter ${quarterOf(now) === x.q && y === now.getFullYear() ? 'now' : ''}" data-action="open-quarter" data-q="${x.q}">
      <div class="q">Quý ${x.q}</div><div class="big">${x.p}%</div><small>${x.n ? `${x.n} mục tiêu` : 'Chưa có mục tiêu'}</small>${bar(x.p)}</button>`).join('')}</div>
  </section>
  <div class="grid">
    <div>${goalSection('year', `Mục tiêu năm ${y}`)}</div>
    <div>${noteSection('year:' + y, 'Nhìn lại năm', 'Năm nay bạn muốn mình trở thành người như thế nào?')}</div>
  </div>`;
}
