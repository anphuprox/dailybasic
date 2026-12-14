// Đồng bộ dữ liệu giữa các thiết bị qua Supabase, và khung đăng nhập.
//
// Cách làm: mỗi người dùng có 1 dòng trong bảng user_state (xem supabase/schema.sql).
// Mỗi lần đồng bộ: tải bản trên cloud → gộp với bản trên máy → đẩy bản đã gộp lên nếu khác.
// Cấu hình (URL + publishable key) được truyền vào từ js/config.js, không viết cứng trong code.

import { esc, uid } from '../core/utils.js';
import { hhmm } from '../core/dates.js';
import { state, onSave, merge, sig, applyState } from '../core/store.js';
import { field } from '../ui/components.js';
import { render } from '../ui/views.js';

const SDK_URL = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
const TABLE = 'user_state';

const DEVICE = localStorage.getItem('dailybasic.device') || (() => {
  const d = uid(); localStorage.setItem('dailybasic.device', d); return d;
})();

let cfg = null, sb = null, user = null, channel = null;
let syncTimer = null, syncing = false, pending = false, lastSync = null, syncErr = '';

/* ---------- Trạng thái trên nút "Đồng bộ" ---------- */
const STATUS = {
  off: ['Đồng bộ', ''], signedout: ['Đăng nhập để đồng bộ', ''],
  pending: ['Đang lưu…', 'busy'], saving: ['Đang đồng bộ…', 'busy'],
  ok: ['Đã đồng bộ', 'ok'], offline: ['Ngoại tuyến', 'warn'], error: ['Lỗi đồng bộ', 'err'],
};
function setStatus(s, msg = '') {
  syncErr = msg;
  const b = document.getElementById('syncBtn'), [text, cls] = STATUS[s];
  b.className = 'btn ghost sync ' + cls;
  b.querySelector('span').textContent = text;
  b.title = msg || text;
}

/* ---------- Đồng bộ ---------- */
function scheduleSync() {
  if (!sb || !user) return;
  clearTimeout(syncTimer);
  setStatus(navigator.onLine ? 'pending' : 'offline');
  syncTimer = setTimeout(syncNow, 1500);
}

async function syncNow() {
  if (!sb || !user) return;
  if (!navigator.onLine) { setStatus('offline'); return; }
  if (syncing) { pending = true; return; }
  clearTimeout(syncTimer);
  syncing = true;
  setStatus('saving');
  try {
    const { data: row, error } = await sb.from(TABLE).select('data').eq('user_id', user.id).maybeSingle();
    if (error) throw error;
    const remote = row?.data;
    if (remote && sig(remote) !== sig(state)) {
      const before = sig(state);
      applyState(merge(state, remote));
      if (sig(state) !== before) render(true);
    }
    if (!remote || sig(remote) !== sig(state)) {
      const { error: e2 } = await sb.from(TABLE).upsert({
        user_id: user.id, data: state, device: DEVICE, updated_at: new Date().toISOString(),
      });
      if (e2) throw e2;
    }
    lastSync = new Date();
    setStatus('ok');
  } catch (e) {
    console.error('Lỗi đồng bộ:', e);
    setStatus(navigator.onLine ? 'error' : 'offline', e?.message || '');
  } finally {
    syncing = false;
    if (pending) { pending = false; syncNow(); }
  }
}

function onUser(u) {
  user = u;
  if (channel) { sb.removeChannel(channel); channel = null; }
  if (!user) { setStatus('signedout'); return; }
  // Thiết bị khác vừa lưu → tải về ngay
  channel = sb.channel('user_state_' + user.id)
    .on('postgres_changes', { event: '*', schema: 'public', table: TABLE, filter: `user_id=eq.${user.id}` },
      p => { if (p.new?.device !== DEVICE) syncNow(); })
    .subscribe();
  syncNow();
}

async function connect() {
  if (sb) return;
  let createClient;
  try { ({ createClient } = await import(SDK_URL)); }
  catch { setStatus('offline'); window.addEventListener('online', connect, { once: true }); return; }
  sb = createClient(cfg.SUPABASE_URL, cfg.SUPABASE_PUBLISHABLE_KEY);
  const { data: { session } } = await sb.auth.getSession();
  onUser(session?.user || null);
  sb.auth.onAuthStateChange((_ev, session) => {
    const u = session?.user || null;
    if ((u && u.id) !== (user && user.id)) setTimeout(() => onUser(u), 0);
  });
}

/* ---------- Khung đăng nhập / tài khoản ---------- */
const dlg = document.getElementById('syncDlg');

function authMsg(e) {
  const m = (e?.message || '').toLowerCase();
  if (m.includes('invalid login')) return 'Email hoặc mật khẩu không đúng.';
  if (m.includes('not confirmed')) return 'Email chưa được xác nhận. Mở thư từ Supabase, bấm link xác nhận rồi đăng nhập lại.';
  if (m.includes('already registered')) return 'Email này đã có tài khoản. Bấm Đăng nhập.';
  if (m.includes('password')) return 'Mật khẩu cần ít nhất 6 ký tự.';
  if (m.includes('rate limit')) return 'Thử quá nhiều lần. Đợi vài phút rồi thử lại.';
  return e?.message || 'Không thực hiện được. Thử lại sau.';
}

const closeBtn = `<div class="dlg-actions"><button class="btn primary" value="cancel">Đóng</button></div>`;

function openDialog() {
  let body;
  if (!cfg) {
    body = `<h2>Đồng bộ chưa được bật</h2>
      <p>Chưa có cấu hình Supabase. Trên máy: tạo file <b>.env</b> rồi chạy <b>scripts/gen-config.ps1</b>. Trên web: thêm secrets cho GitHub Actions. Xem README để biết chi tiết.</p>${closeBtn}`;
  } else if (!sb) {
    body = `<h2>Chưa kết nối được</h2><p>Không tải được thư viện đồng bộ. Kiểm tra kết nối mạng, app sẽ tự thử lại khi có mạng.</p>${closeBtn}`;
  } else if (!user) {
    body = `<h2>Đồng bộ giữa các thiết bị</h2>
      <p class="muted">Đăng nhập cùng một tài khoản trên mọi thiết bị để dùng chung dữ liệu. Dữ liệu đang có trên máy này sẽ được gộp vào tài khoản.</p>
      ${field('Email', `<input type="email" name="email" autocomplete="email" required>`)}
      ${field('Mật khẩu', `<input type="password" name="password" autocomplete="current-password" minlength="6" required>`)}
      <p class="err"></p><p class="note-ok"></p>
      <div class="dlg-actions"><button class="btn" value="cancel">Huỷ</button><button class="btn" value="signup">Tạo tài khoản</button><button class="btn primary" value="signin">Đăng nhập</button></div>`;
  } else {
    body = `<h2>Đồng bộ</h2>
      <p>Đang đăng nhập bằng <b>${esc(user.email)}</b>.</p>
      <p class="muted">${lastSync ? `Đồng bộ lần cuối lúc ${hhmm(lastSync)}.` : 'Chưa đồng bộ lần nào trong phiên này.'}${syncErr ? `<br>Lỗi gần nhất: ${esc(syncErr)}` : ''}</p>
      <div class="dlg-actions"><button class="btn" value="signout">Đăng xuất</button><button class="btn" value="cancel">Đóng</button><button class="btn primary" value="sync">Đồng bộ ngay</button></div>`;
  }
  dlg.innerHTML = `<form method="dialog" novalidate>${body}</form>`;
  dlg.showModal();
}

async function onDialogSubmit(e) {
  const v = e.submitter?.value;
  if (!v || v === 'cancel') return;
  e.preventDefault();
  const f = e.target, errEl = f.querySelector('.err'), okEl = f.querySelector('.note-ok');

  if (v === 'signin' || v === 'signup') {
    const email = f.elements.email.value.trim(), password = f.elements.password.value;
    errEl.textContent = ''; okEl.textContent = '';
    if (!email || password.length < 6) { errEl.textContent = 'Nhập email và mật khẩu (ít nhất 6 ký tự).'; return; }
    e.submitter.disabled = true;
    const { data, error } = v === 'signin'
      ? await sb.auth.signInWithPassword({ email, password })
      : await sb.auth.signUp({ email, password });
    e.submitter.disabled = false;
    if (error) { errEl.textContent = authMsg(error); return; }
    if (v === 'signup' && !data.session) {
      okEl.textContent = 'Đã tạo tài khoản. Mở thư xác nhận Supabase gửi tới email của bạn, bấm link trong thư, rồi quay lại bấm Đăng nhập.';
      return;
    }
    dlg.close();
  } else if (v === 'sync') {
    dlg.close(); syncNow();
  } else if (v === 'signout') {
    await sb.auth.signOut(); dlg.close();
  }
}

/* ---------- Khởi động ---------- */
export function initSync(config) {
  document.getElementById('syncBtn').addEventListener('click', openDialog);
  dlg.addEventListener('submit', onDialogSubmit);
  if (!config?.SUPABASE_URL || !config?.SUPABASE_PUBLISHABLE_KEY) { setStatus('off'); return; }
  cfg = config;
  onSave(scheduleSync);
  window.addEventListener('online', () => syncNow());
  window.addEventListener('offline', () => { if (user) setStatus('offline'); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncNow(); });
  connect();
}
