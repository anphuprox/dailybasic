// Đổi link nhạc người dùng dán vào thành địa chỉ trình phát nhúng.
// Chỉ nhận các trang trong danh sách dưới đây; trả về null nếu không hỗ trợ.

const ID = /^[\w-]+$/;
const ok = s => (s && ID.test(s) ? s : null);

function youtube(u) {
  const list = ok(u.searchParams.get('list'));
  const parts = u.pathname.split('/').filter(Boolean);
  const video = u.hostname === 'youtu.be' ? ok(parts[0])
    : ['shorts', 'live', 'embed'].includes(parts[0]) && parts[1] !== 'videoseries' ? ok(parts[1])
    : ok(u.searchParams.get('v'));
  if (!list && !video) return null;
  return {
    name: 'YouTube', height: 220,
    src: `https://www.youtube.com/embed/${video || 'videoseries'}${list ? `?list=${list}` : ''}`,
  };
}

function spotify(u) {
  const m = u.pathname.match(/^\/(?:intl-[\w-]+\/)?(?:embed\/)?(playlist|album|track|artist|show|episode)\/(\w+)/);
  return m && { name: 'Spotify', height: 352, src: `https://open.spotify.com/embed/${m[1]}/${m[2]}` };
}

function soundcloud(u) {
  if (u.pathname.split('/').filter(Boolean).length < 2) return null;
  const url = encodeURIComponent(`https://soundcloud.com${u.pathname}`);
  return { name: 'SoundCloud', height: 300, src: `https://w.soundcloud.com/player/?url=${url}` };
}

const HOSTS = {
  'youtube.com': youtube, 'm.youtube.com': youtube, 'music.youtube.com': youtube, 'youtu.be': youtube,
  'open.spotify.com': spotify, 'soundcloud.com': soundcloud, 'm.soundcloud.com': soundcloud,
};

export function parsePlaylist(text) {
  text = (text || '').trim();
  if (!text) return null;
  let u;
  try { u = new URL(/^https?:\/\//i.test(text) ? text : 'https://' + text); } catch { return null; }
  const host = u.hostname.replace(/^www\./, '');
  return Object.hasOwn(HOSTS, host) ? HOSTS[host](u) : null;
}
