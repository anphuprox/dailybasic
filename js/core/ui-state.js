// Trạng thái màn hình: đang xem tab nào và ngày nào.

import { startOfDay, yearKey, quarterKey, weekKey } from './dates.js';

export const ui = {
  view: 'day',                     // 'day' | 'week' | 'quarter' | 'year'
  cursor: startOfDay(new Date()),  // ngày đang xem; tuần/quý/năm suy ra từ ngày này
};

// Khoá kỳ (năm/quý/tuần) chứa ngày đang xem.
export function periodFor(level) {
  const c = ui.cursor;
  return level === 'year' ? yearKey(c) : level === 'quarter' ? quarterKey(c) : weekKey(c);
}
