const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, '..', 'node_modules', '@electron-toolkit', 'utils', 'dist', 'index.cjs');

if (!fs.existsSync(file)) {
    console.log('Skipping patch: @electron-toolkit/utils not found');
    process.exit(0);
}

// Patched version: lazy-loads electron inside functions instead of at module
// top-level, so it doesn't cache the npm stub before Electron's module
// interceptor can handle require('electron') from the main process.
const patched = `'use strict';

// Lazy-load electron to avoid caching the npm stub before Electron's module
// interceptor can properly handle require('electron') from the main process.
function getElectron() {
  return require('electron');
}

const is = {
  dev: process.env.NODE_ENV === 'development'
};

const platform = {
  isWindows: process.platform === "win32",
  isMacOS: process.platform === "darwin",
  isLinux: process.platform === "linux"
};

const electronApp = {
  setAppUserModelId(id) {
    if (platform.isWindows)
      getElectron().app.setAppUserModelId(is.dev ? process.execPath : id);
  },
  setAutoLaunch(auto) {
    if (platform.isLinux)
      return false;
    const isOpenAtLogin = () => {
      return getElectron().app.getLoginItemSettings().openAtLogin;
    };
    if (isOpenAtLogin() !== auto) {
      getElectron().app.setLoginItemSettings({ openAtLogin: auto });
      return isOpenAtLogin() === auto;
    } else {
      return true;
    }
  },
  skipProxy() {
    return getElectron().session.defaultSession.setProxy({ mode: "direct" });
  }
};

const optimizer = {
  watchWindowShortcuts(window, shortcutOptions) {
    if (!window)
      return;
    const { webContents } = window;
    const { escToCloseWindow = false, zoom = false } = shortcutOptions || {};
    webContents.on("before-input-event", (event, input) => {
      if (input.type === "keyDown") {
        if (!is.dev) {
          if (input.code === "KeyR" && (input.control || input.meta))
            event.preventDefault();
          if (input.code === "KeyI" && (input.alt && input.meta || input.control && input.shift)) {
            event.preventDefault();
          }
        } else {
          if (input.code === "F12") {
            if (webContents.isDevToolsOpened()) {
              webContents.closeDevTools();
            } else {
              webContents.openDevTools({ mode: "undocked" });
              console.log("Open dev tool...");
            }
          }
        }
        if (escToCloseWindow) {
          if (input.code === "Escape" && input.key !== "Process") {
            window.close();
            event.preventDefault();
          }
        }
        if (!zoom) {
          if (input.code === "Minus" && (input.control || input.meta))
            event.preventDefault();
          if (input.code === "Equal" && input.shift && (input.control || input.meta))
            event.preventDefault();
        }
      }
    });
  },
  registerFramelessWindowIpc() {
    getElectron().ipcMain.on("win:invoke", (event, action) => {
      const win = getElectron().BrowserWindow.fromWebContents(event.sender);
      if (win) {
        if (action === "show") {
          win.show();
        } else if (action === "showInactive") {
          win.showInactive();
        } else if (action === "min") {
          win.minimize();
        } else if (action === "max") {
          const isMaximized = win.isMaximized();
          if (isMaximized) {
            win.unmaximize();
          } else {
            win.maximize();
          }
        } else if (action === "close") {
          win.close();
        }
      }
    });
  }
};

exports.electronApp = electronApp;
exports.is = is;
exports.optimizer = optimizer;
exports.platform = platform;
`;

fs.writeFileSync(file, patched, 'utf-8');
console.log('Patched @electron-toolkit/utils (lazy electron loading)');
