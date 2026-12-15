// Đồng bộ dữ liệu giữa các thiết bị qua Supabase, và khung tài khoản (nút trạng thái trên thanh đầu trang).
//
// Cách làm: mỗi người dùng có 1 dòng trong bảng user_state (xem supabase/schema.sql).
// Mỗi lần đồng bộ: tải bản trên cloud → gộp với bản trên máy → đẩy bản đã gộp lên nếu khác.
// Việc đăng nhập do js/auth/auth.js lo; khi tới đây thì người dùng đã được phép vào app.

import { esc, uid } from '../core/utils.js';
import { hhmm } from '../core/dates.js';
import { state, onSave, merge, sig, applyState } from '../core/store.js';
import { render } from '../ui/views.js';
import { reconnect, logout } from '../auth/auth.js';

const TABLE = 'user_state';

const DEVICE = localStorage.getItem('dailybasic.device') || (() => {
  const d = uid(); localStorage.setItem('dailybasic.device', d); return d;
})();

let sb = null, user = null;
let syncTimer = null, syncing = false, pending = false, lastSync = null, syncErr = '';
let rev = 0, syncedRev = -1; // số lần sửa, và lần sửa cuối đã nằm trên cloud

/* ---------- Trạng thái trên nút ---------- */
const STATUS = {
  pending: ['Đang lưu…', 'busy'], saving: ['Đang đồng bộ…', 'busy'],
  ok: ['Đã đồng bộ', 'ok'], offline: ['Ngoại tuyến', 'warn'], error: ['Lỗi đồng bộ', 'err'],
};
function setStatus(s, msg = '') {
  syncErr = msg;
  const b = document.getElementById('syncBtn'), [text, cls] = STATUS[s];
  b.className = 'btn ghost sync ' + cls;
  b.querySelector('span').textContent = text;
  b.title = msg || `${text}. Bấm để xem tài khoản`;
}

/* ---------- Đồng bộ ---------- */
function scheduleSync() {
  rev++;
  clearTimeout(syncTimer);
  setStatus(sb && navigator.onLine ? 'pending' : 'offline');
  syncTimer = setTimeout(syncNow, 1500);
}

async function syncNow() {
  if (!sb || !navigator.onLine) { setStatus('offline'); return; }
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
    const sending = rev;
    if (!remote || sig(remote) !== sig(state)) {
      const { error: e2 } = await sb.from(TABLE).upsert({
        user_id: user.id, data: state, device: DEVICE, updated_at: new Date().toISOString(),
      });
      if (e2) throw e2;
    }
    syncedRev = sending;
    lastSync = new Date();
    setStatus(rev === sending ? 'ok' : 'pending');
  } catch (e) {
    console.error('Lỗi đồng bộ:', e);
    setStatus(navigator.onLine ? 'error' : 'offline', e?.message || '');
  } finally {
    syncing = false;
    if (pending) { pending = false; syncNow(); }
  }
}

function listen() {
  // Thiết bị khác vừa lưu → tải về ngay
  sb.channel('user_state_' + user.id)
    .on('postgres_changes', { event: '*', schema: 'public', table: TABLE, filter: `user_id=eq.${user.id}` },
      p => { if (p.new?.device !== DEVICE) syncNow(); })
    .subscribe();
}

async function onOnline() {
  if (!sb) {
    sb = await reconnect(user);
    if (sb) listen();
  }
  syncNow();
}

/* ---------- Khung tài khoản ---------- */
const dlg = document.getElementById('syncDlg');

function openDialog() {
  dlg.innerHTML = `<form method="dialog"><h2>Tài khoản</h2>
    <p>Đang đăng nhập bằng <b>${esc(user.email)}</b>.</p>
    <p class="muted">${lastSync ? `Đồng bộ lần cuối lúc ${hhmm(lastSync)}.` : 'Chưa đồng bộ lần nào từ khi mở trang.'}${syncErr ? `<br>Lỗi gần nhất: ${esc(syncErr)}` : ''}
      <br>Đăng xuất sẽ xoá dữ liệu trên máy này. Dữ liệu đã đồng bộ vẫn còn trong tài khoản.</p>
    <div class="dlg-actions"><button class="btn" value="signout">Đăng xuất</button><button class="btn" value="cancel">Đóng</button><button class="btn primary" value="sync">Đồng bộ ngay</button></div></form>`;
  dlg.showModal();
}

// Đăng xuất xoá dữ liệu trên máy, nên phải chắc chắn mọi thay đổi đã lên cloud trước.
async function signOut(btn) {
  btn.disabled = true; btn.textContent = 'Đang lưu…';
  for (let i = 0; syncing && i < 40; i++) await new Promise(r => setTimeout(r, 250));
  if (syncedRev !== rev) await syncNow();
  if (syncedRev !== rev && !confirm('Có thay đổi chưa đồng bộ được. Đăng xuất bây giờ sẽ mất các thay đổi đó. Vẫn đăng xuất?')) {
    dlg.close();
    return;
  }
  await logout();
}

function onDialogSubmit(e) {
  const v = e.submitter?.value;
  if (v === 'sync') onOnline();
  if (v === 'signout') { e.preventDefault(); signOut(e.submitter); }
}

/* ---------- Khởi động ---------- */
export function startSync(session) {
  ({ sb, user } = session);
  document.getElementById('syncBtn').addEventListener('click', openDialog);
  dlg.addEventListener('submit', onDialogSubmit);
  onSave(scheduleSync);
  window.addEventListener('online', onOnline);
  window.addEventListener('offline', () => setStatus('offline'));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') onOnline(); });
  if (sb) listen();
  syncNow();
}
