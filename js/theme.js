// Chế độ sáng/tối. Nạp trong <head> như script thường (không phải module) để đặt màu
// trước khi trang hiện ra, tránh nháy màu.
//
// Mặc định theo hệ thống. Bấm nút để đổi; nếu chọn trùng với hệ thống thì quay về theo hệ thống.
(() => {
  const KEY = 'dailybasic.theme';
  const system = matchMedia('(prefers-color-scheme: dark)');
  const systemTheme = () => (system.matches ? 'dark' : 'light');
  const current = () => localStorage.getItem(KEY) || systemTheme();

  function apply() {
    const dark = current() === 'dark';
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    const btn = document.getElementById('themeBtn');
    if (!btn) return;
    btn.textContent = dark ? '☀' : '☾';
    btn.title = dark ? 'Chuyển sang chế độ sáng' : 'Chuyển sang chế độ tối';
    btn.setAttribute('aria-label', btn.title);
  }

  apply();
  system.addEventListener('change', apply);
  window.addEventListener('storage', e => { if (e.key === KEY) apply(); });
  document.addEventListener('DOMContentLoaded', () => {
    apply();
    document.getElementById('themeBtn').addEventListener('click', () => {
      const next = current() === 'dark' ? 'light' : 'dark';
      if (next === systemTheme()) localStorage.removeItem(KEY); else localStorage.setItem(KEY, next);
      apply();
    });
  });
})();
