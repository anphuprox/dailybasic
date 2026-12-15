// Các khối nội dung lớn: danh sách mục tiêu, việc, thói quen, ghi chú, bảng/lịch thói quen.

import { esc } from '../core/utils.js';
import { state } from '../core/store.js';
import { ui, periodFor } from '../core/ui-state.js';
import { DOW, dateKey, fmtShort, quarterKey, yearKey, quarterOf, isFuture } from '../core/dates.js';
import { cvar } from '../domain/colors.js';
import { PRIORITY, tp } from '../domain/tasks.js';
import { LEVEL, goalById, goalsOf, progress, avgProgress, periodRange, linkedHabits, parentOptionsFor } from '../domain/goals.js';
import { WD_ORDER, habitActive, habitDone, hp, hcount, streak, daysLabel, habitRate } from '../domain/habits.js';
import { levelOf } from '../domain/stats.js';
import { taskSessions } from '../domain/focus.js';
import { bar, segBar, counter, legend, hmGrid, habitCell } from './components.js';

const unitText = o => `${o.target}${o.unit ? ' ' + esc(o.unit) : ''}`;

/* ---------- Mục tiêu ---------- */

export function goalSection(level, heading) {
  const goals = goalsOf(level, periodFor(level));
  const parentLevel = LEVEL[level].parent;
  const opts = parentLevel ? parentOptionsFor(level, periodFor(level)) : [];
  const parentSelect = parentLevel
    ? `<select name="parent" aria-label="Thuộc mục tiêu ${LEVEL[parentLevel].label}"><option value="">Thuộc mục tiêu ${LEVEL[parentLevel].label}…</option>${opts.map(o => `<option value="${o.id}">${esc(o.title)}</option>`).join('')}</select>`
    : '';
  return `<section class="sheet">
    <h2>${heading}${goals.length ? `<span class="count">${goals.length} mục tiêu, trung bình ${avgProgress(goals)}%</span>` : ''}</h2>
    <form class="add" data-form="goal" data-level="${level}">
      <input type="text" name="title" placeholder="Mục tiêu ${LEVEL[level].label} này của bạn là gì?" required>
      ${parentSelect}
      <button class="btn primary">Thêm mục tiêu</button>
    </form>
    ${goals.length ? `<ul class="list">${goals.map(goalItem).join('')}</ul>` : `<div class="empty">Chưa có mục tiêu ${LEVEL[level].label} này. Viết ra 1 đến 3 điều bạn muốn đạt được.</div>`}
  </section>`;
}

function goalItem(g) {
  const p = progress(g);
  const parent = g.parentId && goalById(g.parentId);
  let children = '';
  if (g.level === 'week') {
    const ts = state.tasks.filter(t => t.goalId === g.id);
    if (ts.length) children = `<div class="meta">${ts.filter(t => t.done).length}/${ts.length} việc đã xong</div>`;
  } else {
    const kids = state.goals.filter(c => c.parentId === g.id), hs = linkedHabits(g), [a, b] = periodRange(g.level, g.period);
    if (kids.length || hs.length) children = `<div class="children">${
      kids.map(k => `<div><span>${k.done ? '✓ ' : ''}${esc(k.title)}</span><span>${progress(k)}%</span></div>`).join('')}${
      hs.map(h => { const r = habitRate(h, a, b);
        return `<div><span>Thói quen: ${esc(h.title)}</span><span>${r.pct === null ? 'chưa bắt đầu' : r.pct + '%'}</span></div>`; }).join('')}</div>`;
  }
  return `<li class="${g.done ? 'done' : ''}">
    <input type="checkbox" class="check" data-action="toggle-goal" data-id="${g.id}" ${g.done ? 'checked' : ''} aria-label="Hoàn thành mục tiêu">
    <div class="body">
      <div class="title">${esc(g.title)}</div>
      ${parent ? `<div class="meta"><span class="tag">${esc(parent.title)}</span></div>` : ''}
      ${bar(p)}
      ${children}
    </div>
    <span class="pct">${p}%</span>
    <div class="actions">
      <button class="icon" data-action="edit-goal" data-id="${g.id}" aria-label="Sửa">✎</button>
      <button class="icon" data-action="del-goal" data-id="${g.id}" aria-label="Xoá">✕</button>
    </div>
  </li>`;
}

// Khối "Mục tiêu đang theo đuổi" ở trang Hôm nay
export function chainBlock(label, goals, v) {
  return `<div>
    <div class="chain-head">${label}${goals.length ? `<span>${avgProgress(goals)}%</span>` : ''}</div>
    ${goals.length
      ? goals.map(g => { const p = progress(g);
          return `<div class="chain-item"><div class="row"><span class="${g.done ? 'muted' : ''}">${g.done ? '✓ ' : ''}${esc(g.title)}</span><span class="pct">${p}%</span></div>${bar(p)}</div>`; }).join('')
      : `<div class="empty" style="font-size:14.5px;margin-top:4px">Chưa đặt mục tiêu. <a href="#" data-action="goto" data-view="${v}">Đặt mục tiêu ${label.toLowerCase()}</a></div>`}
  </div>`;
}

export function noteSection(key, label, placeholder) {
  return `<section class="side"><h2>${label}</h2>
    <textarea data-note="${key}" placeholder="${placeholder}">${esc(state.notes[key] || '')}</textarea></section>`;
}

/* ---------- Việc ---------- */

export function taskItem(t) {
  const g = t.goalId && goalById(t.goalId), n = taskSessions(t.id);
  return `<li class="${t.done ? 'done' : ''}" style="${cvar(t)}">
    <input type="checkbox" class="check" data-action="toggle-task" data-id="${t.id}" ${t.done ? 'checked' : ''} aria-label="Hoàn thành">
    <div class="body"><div class="title">${esc(t.title)}</div>
      <div class="meta"><span class="prio ${t.priority}">${PRIORITY[t.priority]}</span>${g ? `<span class="tag">${esc(g.title)}</span>` : ''}${n ? `<span>${n} phiên tập trung</span>` : ''}</div>
      ${t.target ? counter(t.count || 0, t.target, t.unit, `data-action="count-task" data-id="${t.id}"`)
                 : segBar(tp(t), `data-action="set-progress" data-id="${t.id}"`)}</div>
    <div class="actions">
      <button class="icon" data-action="focus-task" data-id="${t.id}" aria-label="Tập trung vào việc này" title="Tập trung vào việc này">▶</button>
      <button class="icon" data-action="edit-task" data-id="${t.id}" aria-label="Sửa">✎</button>
      <button class="icon" data-action="del-task" data-id="${t.id}" aria-label="Xoá">✕</button>
    </div>
  </li>`;
}

/* ---------- Thói quen ---------- */

// Lựa chọn mục tiêu quý/năm (của kỳ đang xem) để gắn thói quen
export function habitGoalOptions(selectedId) {
  const c = ui.cursor;
  const qs = goalsOf('quarter', quarterKey(c)), ys = goalsOf('year', yearKey(c));
  const opt = g => `<option value="${g.id}" ${g.id === selectedId ? 'selected' : ''}>${esc(g.title)}</option>`;
  const cur = selectedId && ![...qs, ...ys].some(g => g.id === selectedId) && goalById(selectedId);
  return (cur ? opt(cur) : '')
    + (qs.length ? `<optgroup label="Quý ${quarterOf(c)}">${qs.map(opt).join('')}</optgroup>` : '')
    + (ys.length ? `<optgroup label="Năm ${c.getFullYear()}">${ys.map(opt).join('')}</optgroup>` : '');
}

export function weekdayPicker(selected) {
  return `<div class="wd" role="group" aria-label="Lặp lại vào">${WD_ORDER.map(x =>
    `<label><input type="checkbox" name="days" value="${x}" ${selected.includes(x) ? 'checked' : ''}>${DOW[x]}</label>`).join('')}</div>`;
}

// Khối thói quen ở trang Hôm nay
export function habitSection(active) {
  const dk = dateKey(ui.cursor);
  const rest = state.habits.filter(h => !active.includes(h) && dk >= h.start);
  const done = active.filter(h => habitDone(h, dk)).length;
  const future = isFuture(ui.cursor);
  return `<section class="sheet">
    <h2>Thói quen${active.length ? `<span class="count">${done}/${active.length}</span>` : ''}</h2>
    <form class="add" data-form="habit">
      <input type="text" name="title" placeholder="Thêm thói quen, ví dụ: uống nước" required>
      <input type="text" name="amount" class="amount" placeholder="Mục tiêu mỗi lần, vd: 8 ly" aria-label="Mục tiêu bằng số mỗi lần (không bắt buộc)">
      <select name="hgoal" aria-label="Góp vào mục tiêu quý hoặc năm"><option value="">Góp vào mục tiêu quý/năm…</option>${habitGoalOptions(null)}</select>
      ${weekdayPicker(WD_ORDER)}
      <button class="btn primary">Thêm thói quen</button>
    </form>
    ${active.length ? `<ul class="list">${active.map(h => habitItem(h, dk, future)).join('')}</ul>` : `<div class="empty">Không có thói quen nào cho ngày này.</div>`}
    ${rest.length ? `<p class="hint">Nghỉ hôm nay: ${rest.map(h => esc(h.title)).join(', ')}</p>` : ''}
  </section>`;
}

function habitItem(h, dk, future) {
  const s = streak(h), g = h.goalId && goalById(h.goalId);
  return `<li class="${habitDone(h, dk) ? 'done' : ''}" style="${cvar(h)}">
    <input type="checkbox" class="check sq" data-action="toggle-habit" data-id="${h.id}" data-date="${dk}" ${habitDone(h, dk) ? 'checked' : ''} ${future ? 'disabled title="Chưa tới ngày này"' : ''} aria-label="Đã làm">
    <div class="body"><div class="title">${esc(h.title)}</div>
      <div class="meta">${daysLabel(h.days)}${h.target ? `, ${unitText(h)} mỗi lần` : ''}${g ? `<span class="tag">${esc(g.title)}</span>` : ''}</div>
      ${h.target ? counter(hcount(h, dk), h.target, h.unit, `data-action="count-habit" data-id="${h.id}" data-date="${dk}"`, future)
                 : segBar(hp(h, dk), `data-action="set-habit-progress" data-id="${h.id}" data-date="${dk}"`, future)}</div>
    ${s ? `<span class="streak" title="${s} lần liên tiếp">🔥 ${s}</span>` : ''}
    <div class="actions">
      <button class="icon" data-action="edit-habit" data-id="${h.id}" aria-label="Sửa">✎</button>
      <button class="icon" data-action="del-habit" data-id="${h.id}" aria-label="Xoá">✕</button>
    </div>
  </li>`;
}

const noHabits = title =>
  `<section class="sheet"><h2>${title}</h2><div class="empty">Chưa có thói quen nào. <a href="#" data-action="goto" data-view="day">Thêm ở trang Hôm nay</a></div></section>`;

// Bảng thói quen × 7 ngày ở tab Tuần
export function habitWeekGrid(days) {
  const hs = state.habits.filter(h => h.start <= dateKey(days[6]));
  if (!hs.length) return noHabits('Thói quen');
  return `<section class="sheet"><h2>Thói quen</h2><div class="table-wrap">
    <table class="habits"><tr><th>Thói quen</th>${days.map(d => `<th>${DOW[d.getDay()]}<br>${fmtShort(d)}</th>`).join('')}<th>Tuần</th><th>Chuỗi</th></tr>
    ${hs.map(h => {
      let sched = 0, ok = 0;
      const cells = days.map(d => {
        const dk = dateKey(d);
        if (!habitActive(h, d)) return `<td><span class="cell off" title="Không có lịch"></span></td>`;
        sched++;
        const p = hp(h, dk), on = p === 100;
        if (on) ok++;
        if (isFuture(d)) return `<td><span class="cell future" title="Chưa tới ngày"></span></td>`;
        const lv = on ? 'on' : p ? 'lv' + levelOf({ items: 1, pct: p }) : '';
        const info = `${fmtShort(d)}: ${h.target ? `${hcount(h, dk)}/${unitText(h)}` : p + '%'}`;
        return `<td><button class="cell ${lv}" data-action="toggle-habit" data-id="${h.id}" data-date="${dk}" title="${info}" aria-label="${esc(h.title)}, ${info}" aria-pressed="${on}">${on ? '✓' : ''}</button></td>`;
      }).join('');
      const s = streak(h);
      return `<tr class="tint" style="${cvar(h)}"><td>${esc(h.title)}</td>${cells}<td class="muted">${ok}/${sched}</td><td class="streak">${s ? `🔥 ${s}` : ''}</td></tr>`;
    }).join('')}</table></div></section>`;
}

// Lịch kiểu GitHub cho từng thói quen ở tab Quý/Năm
export function habitPeriodSection(from, to, label, big = false) {
  const hs = state.habits.filter(h => h.start <= dateKey(to));
  if (!hs.length) return noHabits(`Thói quen trong ${label}`);
  const rows = hs.map(h => ({ h, r: habitRate(h, from, to) }));
  const valid = rows.filter(x => x.r.pct !== null);
  const avg = valid.length ? Math.round(valid.reduce((s, x) => s + x.r.pct, 0) / valid.length) : null;
  return `<section class="sheet"><h2>Thói quen trong ${label}${avg !== null ? `<span class="count">trung bình ${avg}%</span>` : ''}</h2>
    <div class="hh-list">${rows.map(({ h, r }) => { const g = h.goalId && goalById(h.goalId); return `<div class="hh tint" style="${cvar(h)}">
      <div class="hh-head">
        <div><div class="title">${esc(h.title)}</div>
          <div class="meta">${daysLabel(h.days)}${h.target ? `, ${unitText(h)} mỗi lần` : ''}${g ? `<span class="tag">${esc(g.title)}</span>` : ''}</div></div>
        <div class="hh-stats"><b>${r.pct === null ? '–' : r.pct + '%'}</b>
          <span>${r.sched ? `Đạt đủ ${r.full}/${r.sched} ngày${r.best > 1 ? `, chuỗi dài nhất ${r.best}` : ''}` : 'Chưa tới ngày có lịch'}</span></div>
      </div>
      ${hmGrid(from, to, d => habitCell(h, d), big)}
    </div>`; }).join('')}</div>
    <div class="hm-foot"><span>Chấm nhỏ là ngày không có lịch.</span>${legend()}</div></section>`;
}
