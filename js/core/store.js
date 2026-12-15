// Dữ liệu của app: lưu trên máy (localStorage) và theo dõi thay đổi để đồng bộ.
//
// Mỗi mục (việc, mục tiêu, thói quen, lượt tick, ghi chú) có dấu thời gian sửa trong state.meta.
// Khi gộp hai bản, mục nào sửa sau thì thắng; mục bị xoá vẫn giữ dấu thời gian để xoá ở máy khác.

const KEY = 'dailybasic.v1';
const empty = () => ({ goals: [], tasks: [], notes: {}, habits: [], habitLog: {}, focusLog: {}, prefs: {}, meta: {} });

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.goals) return Object.assign(empty(), s);
  } catch { /* dữ liệu hỏng: bắt đầu trống */ }
  return empty();
}

export const state = load();

export function saveLocal() { localStorage.setItem(KEY, JSON.stringify(state)); }

const listeners = [];
// Đăng ký hàm chạy sau mỗi lần lưu (ví dụ: hẹn đồng bộ).
export const onSave = fn => { listeners.push(fn); };

// Mọi thay đổi dữ liệu đi qua save(): đánh dấu mục đã đổi, lưu máy, báo cho bên đồng bộ.
export function save() {
  stamp();
  saveLocal();
  listeners.forEach(fn => fn());
}

// Thay toàn bộ dữ liệu (khôi phục từ file sao lưu).
export function replaceAll(data) {
  Object.assign(state, {
    goals: data.goals, tasks: data.tasks, notes: data.notes || {},
    habits: data.habits || [], habitLog: data.habitLog || {},
    focusLog: data.focusLog || {}, prefs: data.prefs || {},
  });
  save();
}

/* ---------- Theo dõi thay đổi & gộp dữ liệu ---------- */
const COLS = ['goals', 'tasks', 'habits', 'habitLog', 'notes', 'focusLog', 'prefs'];
const isArr = c => c === 'goals' || c === 'tasks' || c === 'habits';
const toMap = (c, v) => isArr(c) ? Object.fromEntries((v || []).map(x => [x.id, x])) : { ...(v || {}) };

function snapshot(s) {
  const snap = {};
  COLS.forEach(c => { const m = toMap(c, s[c]); for (const k in m) snap[c + ':' + k] = JSON.stringify(m[k]); });
  return snap;
}

let lastSnap = snapshot(state);

function stamp() {
  const now = Date.now(), snap = snapshot(state);
  state.meta ||= {};
  for (const k in snap) if (snap[k] !== lastSnap[k]) state.meta[k] = now;
  for (const k in lastSnap) if (!(k in snap)) state.meta[k] = now; // đã xoá
  lastSnap = snap;
}

export function merge(a, b) {
  const ma = a.meta || {}, mb = b.meta || {}, out = { meta: {} };
  COLS.forEach(c => {
    const A = toMap(c, a[c]), B = toMap(c, b[c]), R = {};
    const keys = new Set([...Object.keys(A), ...Object.keys(B)]);
    [ma, mb].forEach(m => { for (const k in m) if (k.startsWith(c + ':')) keys.add(k.slice(c.length + 1)); });
    keys.forEach(k => {
      const mk = c + ':' + k, ta = ma[mk] || 0, tb = mb[mk] || 0;
      const v = tb > ta ? B[k] : ta > tb ? A[k] : (A[k] ?? B[k]);
      if (v !== undefined) R[k] = v;
      const t = Math.max(ta, tb);
      if (t) out.meta[mk] = t;
    });
    out[c] = isArr(c) ? Object.values(R).sort((x, y) => (x.createdAt || 0) - (y.createdAt || 0)) : R;
  });
  return out;
}

// Chữ ký nội dung, dùng để biết hai bản dữ liệu có giống nhau không.
export function sig(s) {
  const e = Object.entries(snapshot(s)).concat(Object.entries(s.meta || {}).map(([k, v]) => ['#' + k, String(v)]));
  return JSON.stringify(e.sort((x, y) => x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0));
}

// Áp bản đã gộp vào dữ liệu hiện tại (không tính là thay đổi mới).
export function applyState(m) {
  COLS.forEach(c => { state[c] = m[c]; });
  state.meta = m.meta;
  lastSnap = snapshot(state);
  saveLocal();
}
