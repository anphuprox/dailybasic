// Khung Nhạc: phát playlist từ link người dùng dán vào (YouTube, Spotify, SoundCloud).
// Link lưu ở state.prefs.playlist nên dùng chung giữa các thiết bị.

import { state, save } from '../core/store.js';
import { parsePlaylist } from '../domain/playlist.js';
import { onPanelOpen } from './dock.js';

const form = document.getElementById('musicForm');
const player = document.getElementById('musicPlayer');
const errEl = document.getElementById('musicErr');

function load(p) {
  const f = document.createElement('iframe');
  f.src = p.src;
  f.height = p.height;
  f.title = `Trình phát ${p.name}`;
  f.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
  f.referrerPolicy = 'strict-origin-when-cross-origin'; // YouTube cần biết trang nhúng
  player.replaceChildren(f);
}

export function bindMusic() {
  // Chỉ tải trình phát khi mở khung lần đầu; mở lại không làm ngắt nhạc.
  onPanelOpen('musicPanel', () => {
    if (player.firstChild) return;
    const url = state.prefs.playlist || '', p = parsePlaylist(url);
    form.elements.url.value = url;
    if (p) load(p); else form.elements.url.focus();
  });

  form.addEventListener('submit', e => {
    e.preventDefault();
    const url = form.elements.url.value.trim(), p = parsePlaylist(url);
    errEl.textContent = '';
    if (!url) {
      delete state.prefs.playlist;
      player.replaceChildren();
    } else if (!p) {
      errEl.textContent = 'Không đọc được link này. Dán link playlist YouTube, Spotify hoặc SoundCloud, lấy từ nút Chia sẻ.';
      return;
    } else {
      state.prefs.playlist = url;
      load(p);
    }
    save();
  });
}
