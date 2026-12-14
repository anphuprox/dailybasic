// Việc hằng ngày: mức ưu tiên, tiến độ và mục tiêu bằng số.

export const PRIORITY = { high: 'Cao', med: 'Vừa', low: 'Thấp' };

// Tiến độ của 1 việc (0–100): theo số đếm nếu có mục tiêu số, ngược lại theo thanh %.
export const tp = t => t.target
  ? Math.min(100, Math.round((t.count || 0) / t.target * 100))
  : (t.progress ?? (t.done ? 100 : 0));

// "5 km" → {target:5, unit:'km'}; trống → null; sai → undefined
export function parseTarget(s) {
  s = (s || '').trim();
  if (!s) return null;
  const m = s.match(/^(\d+(?:[.,]\d+)?)\s*(.*)$/);
  if (!m) return undefined;
  const n = parseFloat(m[1].replace(',', '.'));
  if (!(n > 0)) return undefined;
  return { target: n, unit: m[2].trim() };
}

export const BAD_TARGET = 'Mục tiêu số cần bắt đầu bằng một số, ví dụ: 5 km hoặc 20 trang.';
