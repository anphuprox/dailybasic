// Thanh nhỏ cố định ở góc dưới, mở/đóng hai khung: Pomodoro và Nhạc.
// Nằm ngoài #app nên không bị vẽ lại: nhạc vẫn phát khi chuyển tab hoặc tick việc.

const buttons = [...document.querySelectorAll('#dock [data-panel]')];
const openHandlers = {};

export const onPanelOpen = (id, fn) => { openHandlers[id] = fn; };

// Mở một khung (đóng khung kia); id = null để đóng hết.
export function showPanel(id) {
  buttons.forEach(b => {
    const open = b.dataset.panel === id;
    b.setAttribute('aria-expanded', open);
    document.getElementById(b.dataset.panel).classList.toggle('open', open);
  });
  if (id) openHandlers[id]?.();
}

export function bindDock() {
  buttons.forEach(b => b.addEventListener('click', () =>
    showPanel(b.getAttribute('aria-expanded') === 'true' ? null : b.dataset.panel)));
  document.getElementById('dock').addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    const b = buttons.find(x => x.getAttribute('aria-expanded') === 'true');
    if (b) { showPanel(null); b.focus(); }
  });
}
