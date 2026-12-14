// Khung chỉnh sửa (nút ✎) cho việc, thói quen và mục tiêu.

import { esc } from '../core/utils.js';
import { state, save } from '../core/store.js';
import { parseKey, weekKey } from '../core/dates.js';
import { colorOf } from '../domain/colors.js';
import { PRIORITY, tp, parseTarget, BAD_TARGET } from '../domain/tasks.js';
import { LEVEL, goalById, goalsOf, parentOptionsFor } from '../domain/goals.js';
import { habitById } from '../domain/habits.js';
import { field, swatches } from './components.js';
import { habitGoalOptions, weekdayPicker } from './sections.js';
import { render } from './views.js';

const dlg = document.getElementById('editDlg');
let editing = null;

const amountVal = o => o.target ? esc(`${o.target} ${o.unit || ''}`.trim()) : '';
const colorField = o => `<div class="field"><span>Màu</span>${swatches(colorOf(o))}</div>`;
const options = (list, selected) => list.map(g => `<option value="${g.id}" ${g.id === selected ? 'selected' : ''}>${esc(g.title)}</option>`).join('');

export function openEditor(kind, id) {
  editing = { kind, id };
  let heading, body;
  if (kind === 'task') {
    const t = state.tasks.find(x => x.id === id);
    heading = 'Sửa việc';
    body = field('Tên việc', `<input type="text" name="title" value="${esc(t.title)}" required>`)
      + `<div class="row2">`
      + field('Ngày', `<input type="date" name="date" value="${t.date}" required>`)
      + field('Ưu tiên', `<select name="priority">${Object.entries(PRIORITY).map(([k, v]) => `<option value="${k}" ${t.priority === k ? 'selected' : ''}>${v}</option>`).join('')}</select>`)
      + `</div>`
      + field('Thuộc mục tiêu tuần', `<select name="goal"><option value="">Không gắn mục tiêu</option>${options(goalsOf('week', weekKey(parseKey(t.date))), t.goalId)}</select>`)
      + field('Mục tiêu bằng số', `<input type="text" name="amount" value="${amountVal(t)}" placeholder="Ví dụ: 20 trang. Để trống nếu dùng thanh %">`)
      + colorField(t);
  } else if (kind === 'habit') {
    const h = habitById(id);
    heading = 'Sửa thói quen';
    body = field('Tên thói quen', `<input type="text" name="title" value="${esc(h.title)}" required>`)
      + `<div class="field"><span>Lặp lại vào</span>${weekdayPicker(h.days)}</div>`
      + field('Mục tiêu mỗi lần bằng số', `<input type="text" name="amount" value="${amountVal(h)}" placeholder="Ví dụ: 8 ly. Để trống nếu dùng thanh %">`)
      + field('Góp vào mục tiêu quý hoặc năm', `<select name="hgoal"><option value="">Không gắn mục tiêu</option>${habitGoalOptions(h.goalId)}</select>`)
      + colorField(h);
  } else {
    const g = goalById(id), parentLevel = LEVEL[g.level].parent;
    heading = `Sửa mục tiêu ${LEVEL[g.level].label}`;
    body = field('Tên mục tiêu', `<input type="text" name="title" value="${esc(g.title)}" required>`);
    if (parentLevel) {
      body += field(`Thuộc mục tiêu ${LEVEL[parentLevel].label}`,
        `<select name="parent"><option value="">Không gắn mục tiêu</option>${options(parentOptionsFor(g.level, g.period), g.parentId)}</select>`);
    }
  }
  dlg.innerHTML = `<form method="dialog">
    <h2>${heading}</h2>${body}<p class="err" id="editErr"></p>
    <div class="dlg-actions"><button class="btn" value="cancel" formnovalidate>Huỷ</button><button class="btn primary" value="save">Lưu thay đổi</button></div>
  </form>`;
  dlg.showModal();
  dlg.querySelector('input[name=title]').select();
}

// Trả về false (và hiện lỗi) nếu dữ liệu nhập chưa hợp lệ
function applyEdit(form) {
  const el = form.elements;
  const err = m => { document.getElementById('editErr').textContent = m; return false; };
  const title = el.title.value.trim();
  if (!title) return err('Tên không được để trống.');
  const { kind, id } = editing;

  if (kind === 'goal') {
    const g = goalById(id);
    g.title = title;
    if (el.parent) g.parentId = el.parent.value || null;
    return true;
  }

  const tg = parseTarget(el.amount.value);
  if (tg === undefined) return err(BAD_TARGET);
  const picked = form.querySelector('input[name=color]:checked');
  const color = picked ? +picked.value : undefined;

  if (kind === 'task') {
    const t = state.tasks.find(x => x.id === id), p = tp(t);
    let goal = el.goal.value || null;
    if (el.date.value && el.date.value !== t.date) {
      // Sang tuần khác thì bỏ gắn mục tiêu tuần cũ
      if (weekKey(parseKey(el.date.value)) !== weekKey(parseKey(t.date))) goal = null;
      t.date = el.date.value;
    }
    Object.assign(t, { title, priority: el.priority.value, goalId: goal });
    if (color !== undefined) t.color = color;
    // Đổi giữa thanh % và đếm số mà vẫn giữ phần đã làm
    if (tg) { if (!t.target) t.count = Math.round(p / 100 * tg.target); t.target = tg.target; t.unit = tg.unit; }
    else if (t.target) { t.progress = Math.round(p / 10) * 10; delete t.target; delete t.unit; delete t.count; }
    t.done = tp(t) === 100;
  } else {
    const h = habitById(id);
    const days = [...form.querySelectorAll('input[name=days]:checked')].map(i => +i.value);
    if (!days.length) return err('Chọn ít nhất một ngày lặp lại.');
    Object.assign(h, { title, days, goalId: el.hgoal.value || null });
    if (color !== undefined) h.color = color;
    if (tg) { h.target = tg.target; h.unit = tg.unit; } else { delete h.target; delete h.unit; }
  }
  return true;
}

export function bindEditor() {
  dlg.addEventListener('submit', e => {
    if (e.submitter?.value !== 'save') return;
    if (!applyEdit(e.target)) { e.preventDefault(); return; }
    save();
    render();
  });
}
