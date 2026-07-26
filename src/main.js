'use strict';

const path = require('node:path');
const os = require('node:os');
const {
  app,
  BrowserWindow,
  ipcMain,
  clipboard,
  Notification,
  Tray,
  Menu,
  nativeImage,
} = require('electron');

const APP_ID = 'com.test.electron-widget';

// Windows 11 토스트 알림이 앱 이름으로 뜨도록 AppUserModelId 지정
app.setAppUserModelId(APP_ID);

let mainWindow = null;
let tray = null;

// ─────────────────────────────────────────────────────────────
// 위젯 창 설정 — 개발자는 여기 값만 바꾸면 됩니다.
//   width/height : 창 크기(px)
//   resizable    : true면 사용자가 창 크기를 드래그로 조절 가능
//   minWidth/minHeight : resizable일 때 최소 크기
// ─────────────────────────────────────────────────────────────
const WIDGET = {
  width: 460,
  height: 680,
  resizable: false,
  minWidth: 360,
  minHeight: 480,
};

// 별도 에셋 파일 없이 코드 내에서 트레이 아이콘 생성 (16x16 단색 사각형 PNG data URL)
const TRAY_ICON_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAOUlEQVR42mNgGAWjYBSMglEwCkbBKBgFo2AUjIJRMApGwSgYBaNgFIyCUTAKRsEoGAWjYBQMBQAAKvgAAeX8VJ8AAAAASUVORK5CYII=';

function createTrayIcon() {
  const icon = nativeImage.createFromDataURL(TRAY_ICON_DATA_URL);
  // macOS/Win 트레이에서 적당한 크기로 표시
  return icon.isEmpty() ? nativeImage.createEmpty() : icon;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: WIDGET.width,
    height: WIDGET.height,
    minWidth: WIDGET.minWidth,
    minHeight: WIDGET.minHeight,
    frame: false, // frameless 위젯
    resizable: WIDGET.resizable,
    alwaysOnTop: true,
    skipTaskbar: false,
    show: false,
    backgroundColor: '#1e1e2e',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.loadFile(path.join(__dirname, 'index.html'));

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function createTray() {
  tray = new Tray(createTrayIcon());
  tray.setToolTip('ElectronWidget');

  const contextMenu = Menu.buildFromTemplate([
    {
      label: '위젯 보이기/숨기기',
      click: () => {
        if (!mainWindow) return;
        if (mainWindow.isVisible()) {
          mainWindow.hide();
        } else {
          mainWindow.show();
        }
      },
    },
    { type: 'separator' },
    {
      label: '종료',
      click: () => {
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);
  tray.on('click', () => {
    if (!mainWindow) return;
    mainWindow.isVisible() ? mainWindow.hide() : mainWindow.show();
  });
}

// ---------- IPC 핸들러 ----------

// 입력값 → 결과 (렌더러 ↔ 메인 왕복 검증)
ipcMain.handle('compute:echo', (_event, text) => {
  const value = String(text ?? '');
  return {
    received: value,
    upper: value.toUpperCase(),
    length: value.length,
    reversed: value.split('').reverse().join(''),
    at: new Date().toISOString(),
  };
});

// 시스템 정보 조회
ipcMain.handle('system:info', () => {
  const cpus = os.cpus();
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const toGB = (bytes) => (bytes / 1024 ** 3).toFixed(2);
  return {
    platform: process.platform,
    arch: process.arch,
    osType: os.type(),
    osRelease: os.release(),
    hostname: os.hostname(),
    cpuModel: cpus[0] ? cpus[0].model.trim() : 'unknown',
    cpuCount: cpus.length,
    totalMemGB: toGB(totalMem),
    freeMemGB: toGB(freeMem),
    uptimeMin: Math.round(os.uptime() / 60),
    electron: process.versions.electron,
    node: process.versions.node,
    chrome: process.versions.chrome,
  };
});

// 클립보드
ipcMain.handle('clipboard:read', () => clipboard.readText());
ipcMain.handle('clipboard:write', (_event, text) => {
  clipboard.writeText(String(text ?? ''));
  return true;
});

// OS 알림
ipcMain.handle('notify:show', (_event, payload) => {
  const { title, body } = payload || {};
  if (!Notification.isSupported()) {
    return { supported: false };
  }
  new Notification({
    title: title || 'ElectronWidget',
    body: body || '테스트 알림입니다.',
  }).show();
  return { supported: true };
});

// 항상 위 토글
ipcMain.handle('window:toggleAlwaysOnTop', () => {
  if (!mainWindow) return false;
  const next = !mainWindow.isAlwaysOnTop();
  mainWindow.setAlwaysOnTop(next);
  return next;
});

// 종료
ipcMain.handle('window:quit', () => {
  app.quit();
});

// ---------- 앱 라이프사이클 ----------

app.whenReady().then(() => {
  createWindow();
  createTray();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  // 트레이 상주형 위젯: 창을 닫아도 트레이로 유지 (Windows/Linux),
  // 완전 종료는 트레이 메뉴의 "종료"로.
  if (process.platform !== 'darwin') {
    // 트레이가 있으면 종료하지 않고 유지
    if (!tray) app.quit();
  }
});
