// Trang chính. Chỉ được main.js nạp sau khi đăng nhập thành công.

import { render } from './ui/views.js';
import { bindActions } from './ui/actions.js';
import { bindEditor } from './ui/editor.js';
import { bindDock } from './ui/dock.js';
import { bindPomodoro } from './ui/pomodoro.js';
import { bindMusic } from './ui/music.js';
import { startSync } from './sync/sync.js';

export function startApp(session) {
  bindActions();
  bindEditor();
  render();
  bindDock();
  bindPomodoro();
  bindMusic();
  startSync(session);
}
