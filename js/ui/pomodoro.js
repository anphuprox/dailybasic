// Pomodoro: đồng hồ tập trung / nghỉ.
//
// Trạng thái đồng hồ chỉ nằm trên máy này (localStorage). Khi chạy, lưu thời điểm kết thúc thay vì
// đếm lùi, nên tải lại trang hay trình duyệt làm chậm tab nền cũng không sai giờ.
// Phiên tập trung hoàn thành được ghi vào state.focusLog (có đồng bộ).

import { esc, uid } from '../core/utils.js';
import { state, save, onSave } from '../core/store.js';
import { pad, dateKey } from '../core/dates.js';
import { DEFAULTS, pomoPrefs, logSession, focusOn } from '../domain/focus.js';
import { showPanel, onPanelOpen } from './dock.js';
import { render } from './views.js';

const KEY = 'dailybasic.pomodoro';
const PHASE = { focus: 'Tập trung', short: 'Nghỉ ngắn', long: 'Nghỉ dài' };
const TITLE = document.title;
const $ = id => document.getElementById(id);

const minutes = phase => pomoPrefs()[phase];
const fresh = (phase, round, taskId) =>
  ({ phase, round, taskId, mins: minutes(phase), left: minutes(phase) * 60000, running: false, endAt: 0, sid: null });

function read() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && PHASE[s.phase]) return s; } catch { /* bỏ qua */ }
  return null;
}
let P = read() || fresh('focus', 0, null);
const store = () => localStorage.setItem(KEY, JSON.stringify(P));
const remaining = () => (P.running ? Math.max(0, P.endAt - Date.now()) : P.left);

/* ---------- Báo hết giờ ---------- */
let audio = null;
// Trình duyệt chỉ cho phát tiếng và xin quyền thông báo sau một cú bấm.
function unlockAlerts() {
  try { audio ||= new AudioContext(); audio.resume(); } catch { /* không có âm thanh */ }
  if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
}
function alertDone(text) {
  $('pomoMsg').textContent = text;
  if (audio) [0, 0.25, 0.5].forEach((t, i) => {
    const o = audio.createOscillator(), g = audio.createGain(), at = audio.currentTime + t;
    o.frequency.value = [660, 784, 988][i];
    g.gain.setValueAtTime(0.25, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.5);
    o.connect(g).connect(audio.destination);
    o.start(at); o.stop(at + 0.5);
  });
  // Chrome trên Android không cho tạo thông báo theo cách này
  try { if (Notification.permission === 'granted') new Notification('DailyBasic', { body: text }); } catch { /* bỏ qua */ }
}

/* ---------- Điều khiển ---------- */
function start() {
  P.sid ||= uid();
  P.endAt = Date.now() + P.left;
  P.running = true;
  $('pomoMsg').textContent = '';
  store(); draw();
}
function pause() {
  P.left = remaining();
  P.running = false;
  store(); draw();
}
function reset() {
  P = fresh(P.phase, P.round, P.taskId);
  $('pomoMsg').textContent = '';
  store(); draw();
}
// Bỏ cả chu kỳ, quay về phiên tập trung đầu tiên. Không đụng tới các phiên đã ghi trong focusLog.
function restart() {
  P = fresh('focus', 0, P.taskId);
  $('pomoMsg').textContent = '';
  store(); draw();
}
function next() {
  const wasFocus = P.phase === 'focus';
  const round = P.round + (wasFocus ? 1 : 0);
  const phase = !wasFocus ? 'focus' : round % pomoPrefs().every === 0 ? 'long' : 'short';
  P = fresh(phase, round, P.taskId);
}

function finish() {
  // Tab khác của app có thể đã xử lý phiên này rồi
  const other = read();
  if (other && (other.sid !== P.sid || other.endAt !== P.endAt)) { P = other; draw(); return; }

  const done = P, late = Date.now() - P.endAt;
  next();
  store();
  if (done.phase === 'focus') {
    logSession(dateKey(new Date(done.endAt)), done.sid, done.mins, done.taskId);
    save();
    render(true);
  }
  alertDone(done.phase === 'focus'
    ? `Xong ${done.mins} phút tập trung. Nghỉ ${P.mins} phút nhé.` : 'Hết giờ nghỉ. Sẵn sàng cho phiên tiếp theo.');
  // Hết giờ từ lâu (app đã đóng, máy ngủ) thì không tự chạy tiếp
  if (pomoPrefs().auto && late < 90000) start(); else draw();
}

// Nút ▶ trên một việc: gắn việc đó và bắt đầu tập trung.
export function focusTask(id) {
  unlockAlerts();
  if (P.phase !== 'focus') P = fresh('focus', P.round, id);
  P.taskId = id;
  if (P.running) { store(); draw(); } else start();
  showPanel('pomoPanel');
}

/* ---------- Hiển thị ---------- */
function drawTime() {
  const s = Math.ceil(remaining() / 1000), time = `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
  $('pomoTime').textContent = time;
  $('pomoDockTime').textContent = time;
  $('pomoBar').style.width = `${100 - remaining() / (P.mins * 600)}%`;
  document.title = P.running ? `${time} ${PHASE[P.phase]}` : TITLE;
}

function draw() {
  const p = pomoPrefs(), today = focusOn(dateKey(new Date()));
  const started = P.left < P.mins * 60000;
  $('dock').dataset.phase = P.phase;
  $('pomoPhase').textContent = PHASE[P.phase];
  $('pomoDockPhase').textContent = P.running || started ? PHASE[P.phase] : 'Pomodoro';
  $('pomoRound').textContent = P.phase === 'focus'
    ? `Phiên ${P.round % p.every + 1}/${p.every}` : `Đã xong ${(P.round - 1) % p.every + 1}/${p.every} phiên`;
  $('pomoToggle').textContent = P.running ? 'Tạm dừng' : started ? 'Tiếp tục' : 'Bắt đầu';
  $('pomoRestart').disabled = P.phase === 'focus' && P.round === 0 && !P.running && !started;
  $('pomoSkip').textContent = P.phase === 'focus' ? 'Sang giờ nghỉ' : 'Bỏ qua nghỉ';
  $('pomoToday').textContent = today.n
    ? `Hôm nay: ${today.n} phiên, ${today.mins} phút tập trung` : 'Hôm nay chưa có phiên tập trung nào.';
  drawTasks();
  drawTime();
}

function drawTasks() {
  const sel = $('pomoTask'), dk = dateKey(new Date());
  if (P.taskId && !state.tasks.some(t => t.id === P.taskId)) { P.taskId = null; store(); }
  const list = state.tasks.filter(t => (t.date === dk && !t.done) || t.id === P.taskId);
  const html = `<option value="">Không gắn việc</option>` + list.map(t => `<option value="${t.id}">${esc(t.title)}</option>`).join('');
  if (sel.dataset.html !== html) { sel.innerHTML = html; sel.dataset.html = html; }
  sel.value = P.taskId || '';
}

function fillSettings() {
  const f = $('pomoSettings').elements, p = pomoPrefs();
  ['focus', 'short', 'long', 'every'].forEach(k => { f[k].value = p[k]; });
  f.auto.checked = p.auto;
}
function onSettings() {
  const f = $('pomoSettings').elements, cur = {};
  ['focus', 'short', 'long', 'every'].forEach(k => {
    const n = Math.round(+f[k].value);
    cur[k] = n >= 1 ? Math.min(n, +f[k].max) : DEFAULTS[k];
  });
  cur.auto = f.auto.checked;
  state.prefs.pomo = cur;
  // Chưa bắt đầu thì áp dụng ngay; đang chạy dở thì áp dụng từ phiên sau
  if (!P.running && P.left === P.mins * 60000) { P = fresh(P.phase, P.round, P.taskId); store(); }
  fillSettings();
  save();
}

/* ---------- Khởi động ---------- */
function tick() {
  if (!P.running) return;
  if (remaining() <= 0) finish(); else drawTime();
}

export function bindPomodoro() {
  $('pomoToggle').addEventListener('click', () => { if (P.running) pause(); else { unlockAlerts(); start(); } });
  $('pomoReset').addEventListener('click', reset);
  $('pomoRestart').addEventListener('click', restart);
  $('pomoSkip').addEventListener('click', () => { next(); $('pomoMsg').textContent = ''; store(); draw(); });
  $('pomoTask').addEventListener('change', e => { P.taskId = e.target.value || null; store(); });
  $('pomoSettings').addEventListener('change', onSettings);
  $('pomoSettings').addEventListener('submit', e => e.preventDefault());
  onPanelOpen('pomoPanel', () => { fillSettings(); draw(); });
  onSave(draw);
  window.addEventListener('storage', e => { if (e.key === KEY) { P = read() || P; draw(); } });
  document.addEventListener('visibilitychange', tick);

  // Đếm giờ trong worker: trình duyệt làm chậm setInterval của tab nền tới 1 phút/lần
  try {
    const src = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 500)'], { type: 'text/javascript' }));
    new Worker(src).onmessage = tick;
  } catch { setInterval(tick, 500); }
  draw();
  tick();
}
