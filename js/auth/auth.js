// Cổng đăng nhập. main.js gọi requireLogin() trước khi nạp phần còn lại của app,
// nên khi chưa đăng nhập thì trang chính chưa được dựng và dữ liệu chưa được đọc.
//
// File này không được import core/store.js: store đọc dữ liệu ngay khi được nạp.
//
// Quyền thật sự nằm ở database (RLS trong supabase/schema.sql). Cổng này lo phần giao diện.

const SDK_URL = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
const OWNER = 'dailybasic.owner'; // {id, email}: tài khoản sở hữu dữ liệu đang nằm trên máy này
const LOCAL_DATA = ['dailybasic.v1', 'dailybasic.pomodoro', OWNER];

const MSG = {
  denied: 'Tài khoản này không có quyền dùng DailyBasic.',
  setup: 'Chưa cấu hình danh sách tài khoản trên Supabase. Chạy lại supabase/schema.sql.',
  network: 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.',
  noConfig: 'Chưa có cấu hình Supabase nên chưa đăng nhập được. Xem README để tạo js/config.js.',
};

const gate = document.getElementById('gate');
const form = document.getElementById('loginForm');
const errEl = document.getElementById('loginErr');

let cfg = null, sb = null, sdkTries = 0, leaving = false;

const owner = () => { try { return JSON.parse(localStorage.getItem(OWNER)); } catch { return null; } };
// Nơi thư viện Supabase cất phiên đăng nhập trên máy
const tokenKey = () => `sb-${new URL(cfg.SUPABASE_URL).hostname.split('.')[0]}-auth-token`;

// Nạp thư viện Supabase. Trả về false nếu không có mạng.
async function connect() {
  if (sb) return true;
  try {
    // Thêm ?r= khi thử lại: trình duyệt có thể nhớ lần tải lỗi trước
    const { createClient } = await import(SDK_URL + (sdkTries ? `?r=${sdkTries}` : ''));
    sb = createClient(cfg.SUPABASE_URL, cfg.SUPABASE_PUBLISHABLE_KEY);
    return true;
  } catch { sdkTries++; return false; }
}

// Kiểm tra phiên đăng nhập với Supabase.
// Trả về {user} nếu hợp lệ, hoặc {why: 'signedout' | 'denied' | 'setup' | 'network'}.
async function verify() {
  if (!await connect()) return { why: 'network' };
  const { data: { session }, error } = await sb.auth.getSession();
  if (!session) return { why: error?.name === 'AuthRetryableFetchError' ? 'network' : 'signedout' };
  const r = await sb.rpc('is_allowed');
  if (r.error) {
    console.error('Kiểm tra quyền:', r.error);
    return { why: r.status === 404 ? 'setup' : r.status === 401 || r.status === 403 ? 'signedout' : 'network' };
  }
  return r.data === true ? { user: session.user } : { why: 'denied' };
}

const signOutHere = async () => {
  try { await sb?.auth.signOut({ scope: 'local' }); } catch { /* mất mạng */ }
  localStorage.removeItem(tokenKey()); // mất mạng thì thư viện không tự xoá phiên
};
const clearLocalData = () => LOCAL_DATA.forEach(k => localStorage.removeItem(k));

// Ghi nhận chủ của dữ liệu trên máy. Dữ liệu của tài khoản khác không được gộp vào tài khoản này.
function claim(user) {
  const o = owner();
  if (o && o.id !== user.id) {
    if (!confirm(`Máy này đang giữ dữ liệu của ${o.email}. Đăng nhập tài khoản khác sẽ xoá bản trên máy này; thay đổi chưa đồng bộ sẽ mất. Tiếp tục?`)) return false;
    clearLocalData();
  }
  localStorage.setItem(OWNER, JSON.stringify({ id: user.id, email: user.email }));
  return true;
}

// Phiên kết thúc khi app đang mở (hết hạn, đăng xuất hoặc đổi tài khoản ở tab khác) → về trang đăng nhập.
function watchSession(user) {
  sb.auth.onAuthStateChange((ev, session) => {
    if (leaving) return;
    if (ev === 'SIGNED_OUT' || (session && session.user.id !== user.id)) location.reload();
  });
}

/* ---------- Trang đăng nhập ---------- */
function loginError(e) {
  const m = (e.message || '').toLowerCase();
  if (e.name === 'AuthRetryableFetchError') return MSG.network;
  if (m.includes('invalid login')) return 'Email hoặc mật khẩu không đúng.';
  if (m.includes('not confirmed')) return 'Tài khoản chưa được xác nhận. Kiểm tra lại tài khoản trong Supabase.';
  if (m.includes('rate limit')) return 'Thử quá nhiều lần. Đợi vài phút rồi thử lại.';
  return e.message || 'Không đăng nhập được. Thử lại sau.';
}

async function tryLogin(email, password) {
  if (!await connect()) return { msg: MSG.network };
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) return { msg: loginError(error) };
  const r = await verify();
  if (r.user && claim(r.user)) return { user: r.user };
  await signOutHere();
  return { msg: r.user ? '' : MSG[r.why] || 'Không đăng nhập được. Thử lại sau.' };
}

function askLogin(msg = '') {
  gate.dataset.state = 'form';
  errEl.textContent = msg;
  const el = form.elements, btn = form.querySelector('button');
  el.email.value ||= owner()?.email || '';
  (el.email.value ? el.password : el.email).focus();
  return new Promise(resolve => {
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (btn.disabled) return;
      const email = el.email.value.trim(), password = el.password.value;
      if (!email || !password) { errEl.textContent = 'Nhập email và mật khẩu.'; return; }
      errEl.textContent = '';
      btn.disabled = true; btn.textContent = 'Đang đăng nhập…';
      let r;
      try { r = await tryLogin(email, password); }
      catch (ex) { console.error(ex); r = { msg: loginError(ex) }; }
      btn.disabled = false; btn.textContent = 'Đăng nhập';
      if (r.user) { form.reset(); resolve(r.user); }
      else { errEl.textContent = r.msg; el.password.select(); }
    });
  });
}

/* ---------- Dùng từ bên ngoài ---------- */

// Chỉ hoàn tất khi người dùng được phép vào app. Trả về {sb, user}; sb = null khi vào lúc mất mạng.
export async function requireLogin(config) {
  if (!config?.SUPABASE_URL || !config?.SUPABASE_PUBLISHABLE_KEY) {
    gate.dataset.state = 'blocked';
    errEl.textContent = MSG.noConfig;
    return new Promise(() => {});
  }
  cfg = config;
  const r = await verify();
  let user = r.user && claim(r.user) ? r.user : null;

  if (!user && r.why === 'network') {
    // Mất mạng: chỉ cho vào nếu máy này đang có phiên đăng nhập của chủ dữ liệu
    const o = owner();
    if (o && localStorage.getItem(tokenKey())) return { sb: null, user: o };
  }
  if (!user) {
    if (r.user || r.why === 'denied') await signOutHere();
    user = await askLogin(r.why === 'signedout' ? '' : MSG[r.why]);
  }
  watchSession(user);
  return { sb, user };
}

// Vào app lúc mất mạng, nay có mạng lại: kiểm tra phiên rồi trả về kết nối (null nếu vẫn chưa có mạng).
export async function reconnect(user) {
  const r = await verify();
  if (r.why === 'network') return null;
  if (r.user?.id !== user.id) { location.reload(); return null; }
  watchSession(r.user);
  return sb;
}

// Đăng xuất khỏi máy này: xoá phiên và dữ liệu trên máy, rồi về trang đăng nhập.
export async function logout() {
  leaving = true;
  await signOutHere();
  clearLocalData();
  location.reload();
}
