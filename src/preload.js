'use strict';

const { contextBridge, ipcRenderer } = require('electron');

// 렌더러에는 Node 직접 접근을 노출하지 않고, 안전한 래퍼 API만 공개
contextBridge.exposeInMainWorld('widgetAPI', {
  echo: (text) => ipcRenderer.invoke('compute:echo', text),
  systemInfo: () => ipcRenderer.invoke('system:info'),
  clipboardRead: () => ipcRenderer.invoke('clipboard:read'),
  clipboardWrite: (text) => ipcRenderer.invoke('clipboard:write', text),
  notify: (title, body) => ipcRenderer.invoke('notify:show', { title, body }),
  toggleAlwaysOnTop: () => ipcRenderer.invoke('window:toggleAlwaysOnTop'),
  quit: () => ipcRenderer.invoke('window:quit'),
});
