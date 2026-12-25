const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('dairyDesktop', {
  loadData: () => ipcRenderer.invoke('dairy:load'),
  saveData: (data) => ipcRenderer.invoke('dairy:save', data),
  getInfo: () => ipcRenderer.invoke('dairy:info'),
  exportFile: (opts) => ipcRenderer.invoke('dairy:exportDialog', opts),
  print: () => ipcRenderer.invoke('dairy:print'),
  checkForUpdates: () => ipcRenderer.invoke('dairy:update-check'),
  downloadUpdate: () => ipcRenderer.invoke('dairy:update-download'),
  installUpdate: () => ipcRenderer.invoke('dairy:update-install'),
  installZipUpdate: () => ipcRenderer.invoke('dairy:zip-update'),
  onUpdateStatus: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('dairy:update-status', listener);
    return () => ipcRenderer.removeListener('dairy:update-status', listener);
  }
});