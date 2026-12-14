// Thành phần giao diện nhỏ, dùng lại ở nhiều màn hình. Mỗi hàm trả về một chuỗi HTML.

import { esc } from '../core/utils.js';
import { DOW_FULL, mondayOf, addDays, dateKey, fmt, isToday, isFuture } from '../core/dates.js';
import { NCOLOR } from '../domain/colors.js';
import { hp, hcount } from '../domain/habits.js';
import { groupTasks, dayStats, levelOf, statsText } from '../domain/stats.js';

export const bar = p =>
  `<div class="progress" role="progressbar" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100"><span style="width:${p}%"></span></div>`;

export const field = (label, inner) => `<label class="field"><span>${label}</span>${inner}</label>`;

// Thanh 10 nấc (mỗi nấc 10%) cho việc/thói quen không có mục tiêu số
export function segBar(p, attrs, disabled = false) {
  const segs = [...Array(10)].map((_, i) => {
    const v = (i + 1) * 10;
    return `<button class="${v <= p ? 'on' : ''}" ${attrs} data-v="${v}" title="${v}%" aria-label="Đặt tiến độ ${v}%" ${disabled ? 'disabled' : ''}></button>`;
  }).join('');
  return `<div class="seg ${disabled ? 'disabled' : ''}"><div class="seg-bar">${segs}</div><span class="pct">${p}%</span></div>`;
}

// Bộ đếm có nút − / + cho mục tiêu bằng số
export function counter(count, target, unit, attrs, disabled = false) {
  const p = Math.min(100, Math.round(count / target * 100));
  return `<div class="counter ${disabled ? 'disabled' : ''}">
    <div class="cbar"><div class="progress"><span style="width:${p}%"></span></div></div>
    <span class="cval"><b>${count}</b>/${target}${unit ? ' ' + esc(unit) : ''}</span>
    <button class="cbtn" ${attrs} data-d="-1" aria-label="Bớt 1" ${disabled || count <= 0 ? 'disabled' : ''}>−</button>
    <button class="cbtn plus" ${attrs} data-d="1" aria-label="Thêm 1" ${disabled ? 'disabled' : ''}>+</button>
  </div>`;
}

export const swatches = sel => `<div class="swatches" role="radiogroup" aria-label="Màu">${[...Array(NCOLOR)].map((_, i) =>
  `<label style="--c:var(--c${i})"><input type="radio" name="color" value="${i}" ${i === sel ? 'checked' : ''} aria-label="Màu ${i + 1}"></label>`).join('')}</div>`;

export const legend = () =>
  `<div class="legend">Ít ${[0, 1, 2, 3, 4].map(l => `<span class="hm-cell lv${l}"></span>`).join('')} Nhiều</div>`;

export function navButtons(showToday = true) {
  return `<div class="nav">
    <button class="btn round" data-action="prev" aria-label="Kỳ trước">‹</button>
    ${showToday ? `<button class="btn" data-action="today">Về hôm nay</button>` : ''}
    <button class="btn round" data-action="next" aria-label="Kỳ sau">›</button>
  </div>`;
}

export const periodHead = (title, sub) =>
  `<div class="period"><div><h1>${title}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</div>${navButtons()}</div>`;

/* ---------- Lịch kiểu GitHub ---------- */

// Lưới: cột = tuần, hàng = T2…CN. cellFn(d) trả về HTML của 1 ô (gọi theo thứ tự thời gian).
export function hmGrid(start, end, cellFn, big = false) {
  const cols = [];
  for (let c = mondayOf(start); c <= end; c = addDays(c, 7)) cols.push([...Array(7)].map((_, i) => addDays(c, i)));
  const firstOfMonth = col => col.find(d => d.getDate() === 1 && d >= start && d <= end);
  const html = cols.map((col, ci) => {
    let m = firstOfMonth(col);
    if (!m && ci === 0 && !cols.slice(1, 3).some(firstOfMonth)) m = start;
    const cells = col.map(d => (d < start || d > end) ? `<span class="hm-cell out"></span>` : cellFn(d)).join('');
    return `<div class="hm-col"><span class="hm-month">${m ? `Thg ${m.getMonth() + 1}` : ''}</span>${cells}</div>`;
  }).join('');
  return `<div class="hm ${big ? 'big' : ''}">
      <div class="hm-days"><span></span>${['T2', '', 'T4', '', 'T6', '', 'CN'].map(x => `<span>${x}</span>`).join('')}</div>
      <div class="hm-cols">${html}</div>
    </div>`;
}

// Lịch tiến độ chung (việc + thói quen) kèm dòng thống kê
export function heatmap(start, end, big = false) {
  const byDate = groupTasks();
  let active = 0, sum = 0, counted = 0, best = 0, run = 0;
  return hmGrid(start, end, d => {
    const s = dayStats(d, byDate), fut = isFuture(d), lv = levelOf(s);
    if (!fut) {
      if (s.items) { counted++; sum += s.pct; }
      if (lv) { active++; run++; best = Math.max(best, run); } else run = 0;
    }
    return `<button class="hm-cell ${fut ? 'future' : 'lv' + lv} ${isToday(d) ? 'today' : ''}" data-action="open-day" data-date="${dateKey(d)}" title="${statsText(d, s)}" aria-label="${statsText(d, s)}"></button>`;
  }, big) + `
    <div class="hm-foot">
      <span>${active} ngày có tiến độ${counted ? `, trung bình ${Math.round(sum / counted)}% mỗi ngày` : ''}${best > 1 ? `, chuỗi dài nhất ${best} ngày liên tiếp` : ''}</span>
      ${legend()}
    </div>`;
}

// Một ô lịch của 1 thói quen trong 1 ngày
export function habitCell(h, d) {
  const dk = dateKey(d), head = `${DOW_FULL[d.getDay()]} ${fmt(d)}`;
  if (dk < h.start) return `<span class="hm-cell none" title="${head}: chưa bắt đầu"></span>`;
  if (!h.days.includes(d.getDay())) return `<span class="hm-cell rest" title="${head}: không có lịch"></span>`;
  if (isFuture(d)) return `<button class="hm-cell future" data-action="open-day" data-date="${dk}" title="${head}: chưa tới"></button>`;
  const p = hp(h, dk);
  const info = h.target ? `${hcount(h, dk)}/${h.target}${h.unit ? ' ' + esc(h.unit) : ''}` : `${p}%`;
  return `<button class="hm-cell lv${levelOf({ items: 1, pct: p })} ${isToday(d) ? 'today' : ''}" data-action="open-day" data-date="${dk}" title="${head}: ${info}" aria-label="${esc(h.title)}, ${head}: ${info}"></button>`;
}
