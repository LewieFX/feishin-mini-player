import { createRoot } from 'react-dom/client';

import { MiniPlayerApp } from '/@/renderer/features/mini-player/mini-player-app';

createRoot(document.getElementById('mini-root')!).render(<MiniPlayerApp />);
