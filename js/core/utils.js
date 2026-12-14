// Tiện ích chung, không phụ thuộc dữ liệu của app.

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// Thoát ký tự HTML trước khi chèn chữ do người dùng nhập vào giao diện.
export const esc = s => String(s ?? '').replace(/[&<>"']/g,
  c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
