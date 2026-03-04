import { is } from '@electron-toolkit/utils';
import { BrowserWindow, screen } from 'electron';
import { join } from 'path';

import { store } from '/@/main/features/core/settings';

export function createMiniPlayerWindow(): BrowserWindow {
    const win = new BrowserWindow({
        alwaysOnTop: true,
        frame: false,
        height: 100,
        resizable: false,
        show: false,
        skipTaskbar: true,
        transparent: true,
        webPreferences: {
            backgroundThrottling: false,
            contextIsolation: true,
            nodeIntegration: true,
            preload: join(__dirname, '../preload/index.js'),
            sandbox: false,
            webSecurity: false,
        },
        width: 405,
    });

    if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
        win.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/mini-player.html`);
    } else {
        win.loadFile(join(__dirname, '../renderer/mini-player.html'));
    }

    return win;
}

export function showMiniPlayer(win: BrowserWindow | null): void {
    if (!win) return;

    const savedPos = store.get('mini_player_position') as { x: number; y: number } | undefined;

    if (savedPos) {
        win.setPosition(savedPos.x, savedPos.y);
    } else {
        // Default: bottom-right corner of primary display
        const { height, width, x, y } = screen.getPrimaryDisplay().workArea;
        win.setPosition(x + width - 415, y + height - 115);
    }

    win.show();
}

export function hideMiniPlayer(win: BrowserWindow | null): void {
    if (!win) return;
    win.hide();
}
