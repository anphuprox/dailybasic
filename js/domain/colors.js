// Bảng 8 màu cho việc & thói quen (giá trị màu nằm ở css/tokens.css: --c0 … --c7).

export const NCOLOR = 8;

// Mục cũ chưa có màu: suy ra màu cố định từ id.
export const colorOf = o => o.color ?? [...o.id].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 0) % NCOLOR;

// Thuộc tính style gắn màu cho một phần tử: style="--c:var(--c3)"
export const cvar = o => `--c:var(--c${colorOf(o)})`;

// Chọn màu ít được dùng nhất trong danh sách, để các việc cùng ngày khác màu nhau.
export function pickColor(list) {
  const used = Array(NCOLOR).fill(0);
  list.forEach(o => used[colorOf(o)]++);
  const min = Math.min(...used), start = list.length % NCOLOR;
  for (let k = 0; k < NCOLOR; k++) { const i = (start + k) % NCOLOR; if (used[i] === min) return i; }
  return 0;
}
