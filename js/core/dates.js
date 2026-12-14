// Ngày tháng: khoá ngày "2026-12-14", tuần ISO "2026-W51", quý "2026-Q4", năm "2026".

export const pad = n => String(n).padStart(2, '0');

export function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
export function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
export function dateKey(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
export function parseKey(k) { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); }
export function mondayOf(d) { const day = d.getDay() || 7; return addDays(startOfDay(d), 1 - day); }

export function isoWeek(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y = t.getUTCFullYear();
  return { y, w: Math.ceil(((t - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7) };
}
export function weekKey(d) { const { y, w } = isoWeek(d); return `${y}-W${pad(w)}`; }
// Ngày thứ Hai của tuần ISO, từ khoá "2026-W51"
export function weekStart(key) { const [y, w] = key.split('-W').map(Number); return addDays(mondayOf(new Date(y, 0, 4)), (w - 1) * 7); }
export function quarterOf(d) { return Math.floor(d.getMonth() / 3) + 1; }
export function quarterKey(d) { return `${d.getFullYear()}-Q${quarterOf(d)}`; }
export function yearKey(d) { return String(d.getFullYear()); }

export const DOW = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
export const DOW_FULL = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

export const fmt = d => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
export const fmtShort = d => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
export const hhmm = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const isToday = d => dateKey(d) === dateKey(new Date());
export const isFuture = d => dateKey(d) > dateKey(new Date());
