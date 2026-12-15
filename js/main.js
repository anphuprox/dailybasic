// Điểm khởi động của app.

import { render } from './ui/views.js';
import { bindActions } from './ui/actions.js';
import { bindEditor } from './ui/editor.js';
import { bindDock } from './ui/dock.js';
import { bindPomodoro } from './ui/pomodoro.js';
import { bindMusic } from './ui/music.js';
import { initSync } from './sync/sync.js';

// js/config.js được tạo ra từ .env (trên máy) hoặc từ GitHub Secrets (khi đưa lên web).
// Không có file này thì app vẫn chạy, chỉ lưu trên máy.
let config = null;
try { config = await import('./config.js'); } catch { /* chưa cấu hình đồng bộ */ }

bindActions();
bindEditor();
render();
bindDock();
bindPomodoro();
bindMusic();
initSync(config);
