// Điểm khởi động: đăng nhập trước, rồi mới nạp trang chính.

import { DOW_FULL } from './core/dates.js';
import { requireLogin } from './auth/auth.js';

const now = new Date(), leaf = document.getElementById('gateLeaf');
leaf.classList.toggle('sun', now.getDay() === 0);
leaf.innerHTML = `<div class="leaf-top">Tháng ${now.getMonth() + 1}, ${now.getFullYear()}</div>
  <div class="leaf-num">${now.getDate()}</div><div class="leaf-dow">${DOW_FULL[now.getDay()]}</div>`;

// js/config.js được tạo ra từ .env (trên máy) hoặc từ GitHub Secrets (khi đưa lên web).
let config = null;
try { config = await import('./config.js'); } catch { /* requireLogin sẽ báo thiếu cấu hình */ }

const session = await requireLogin(config);
const gate = document.getElementById('gate');
try {
  const { startApp } = await import('./app.js');
  startApp(session);
  gate.remove();
  document.getElementById('shell').hidden = false;
} catch (e) {
  console.error(e);
  gate.dataset.state = 'blocked';
  document.getElementById('loginErr').textContent = 'Không tải được trang chính. Tải lại trang để thử lại.';
}
