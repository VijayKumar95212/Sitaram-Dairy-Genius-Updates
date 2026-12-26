const { app, BrowserWindow, ipcMain, dialog, Menu } = require('electron');
const { autoUpdater } = require('electron-updater');
const path = require('path');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');
const { spawn } = require('child_process');

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

let mainWindow = null;
let saveQueue = Promise.resolve();
let updaterConfigured = false;

function sendUpdateStatus(payload) {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('dairy:update-status', payload);
}

function createPreUpdateBackup() {
  try {
    const source = getDataFilePath();
    if (!fs.existsSync(source)) return null;
    const dir = getBackupDir();
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const destination = path.join(dir, `Sitaram-PreUpdate-${stamp}.json`);
    fs.copyFileSync(source, destination);
    return destination;
  } catch (err) {
    console.error('Pre-update backup failed:', err);
    throw err;
  }
}

function setupAutoUpdater() {
  if (updaterConfigured || !app.isPackaged) return;
  updaterConfigured = true;
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowDowngrade = false;
  autoUpdater.on('checking-for-update', () => sendUpdateStatus({ state: 'checking', message: 'नया अपडेट चेक हो रहा है…' }));
  autoUpdater.on('update-available', info => sendUpdateStatus({ state: 'available', version: info.version, message: `नया Version ${info.version} उपलब्ध है।` }));
  autoUpdater.on('update-not-available', info => sendUpdateStatus({ state: 'not-available', version: info.version, message: 'आपका ऐप पहले से Updated है।' }));
  autoUpdater.on('download-progress', progress => sendUpdateStatus({ state: 'downloading', percent: Math.round(progress.percent), message: `Update डाउनलोड हो रहा है: ${Math.round(progress.percent)}%` }));
  autoUpdater.on('update-downloaded', info => sendUpdateStatus({ state: 'downloaded', version: info.version, message: `Version ${info.version} डाउनलोड हो गया। Install करने के लिए Restart करें।` }));
  autoUpdater.on('error', err => sendUpdateStatus({ state: 'error', message: `Update में समस्या: ${err.message}` }));
}

function getDataFilePath() {
  return path.join(app.getPath('userData'), 'dairy-data.json');
}

function getBackupDir() {
  const dir = path.join(app.getPath('documents'), 'SitaramDairyBackups');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function writeDailyAutoBackup(jsonString) {
  try {
    const dir = getBackupDir();
    const stamp = new Date().toISOString().slice(0, 10);
    const file = path.join(dir, `Sitaram-AutoBackup-${stamp}.json`);
    fs.writeFileSync(file, jsonString, 'utf8');

    const files = fs.readdirSync(dir)
      .filter(f => f.startsWith('Sitaram-AutoBackup-') && f.endsWith('.json'))
      .sort()
      .reverse();
    for (const old of files.slice(30)) {
      fs.unlinkSync(path.join(dir, old));
    }
  } catch (err) {
    console.error('Auto-backup error:', err);
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    title: 'Sitaram Dairy Genius',
    icon: path.join(__dirname, '..', 'assets', 'sitaram-dairy-icon.png'),
    backgroundColor: '#f3f6fb',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  const template = [
    {
      label: 'File',
      submenu: [
        {
          label: 'Print',
          accelerator: 'CmdOrCtrl+P',
          click: () => mainWindow && mainWindow.webContents.print()
        },
        { type: 'separator' },
        { role: 'quit', label: 'Exit' }
      ]
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' }
      ]
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' }
      ]
    }
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
  mainWindow.loadFile(path.join(__dirname, '..', 'index.html'));
}

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.whenReady().then(() => {
  if (process.platform === 'win32') app.setAppUserModelId('in.sitaramdairy.genius');
  ipcMain.handle('dairy:load', () => {
    try {
      const p = getDataFilePath();
      if (fs.existsSync(p)) {
        return JSON.parse(fs.readFileSync(p, 'utf8'));
      }
      return null;
    } catch (err) {
      console.error('Load error:', err);
      return null;
    }
  });

  ipcMain.handle('dairy:save', (_event, payload) => {
    // Serialize writes: rapid edits must never race over the same temporary file.
    const task = saveQueue.then(() => {
      const p = getDataFilePath();
      const tmp = `${p}.${process.pid}.${Date.now()}.tmp`;
      const json = JSON.stringify(payload);
      try {
        fs.writeFileSync(tmp, json, 'utf8');
        fs.renameSync(tmp, p);
        writeDailyAutoBackup(json);
        return { ok: true, backupDir: getBackupDir() };
      } finally {
        if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
      }
    });
    saveQueue = task.catch(err => console.error('Save error:', err));
    return task.catch(err => ({ ok: false, error: err.message }));
  });

  ipcMain.handle('dairy:info', () => ({
    isDesktop: true,
    appName: app.getName(),
    appVersion: app.getVersion(),
    isPackaged: app.isPackaged,
    platform: process.platform,
    dataFile: getDataFilePath(),
    backupDir: getBackupDir()
  }));

  ipcMain.handle('dairy:zip-update', async () => {
    if (!app.isPackaged || process.platform !== 'win32') return { ok: false, message: 'ZIP Update केवल Installed Windows App में उपलब्ध है।' };
    const picked = await dialog.showOpenDialog(mainWindow, {
      title: 'Sitaram Dairy Genius Update ZIP चुनें',
      properties: ['openFile'],
      filters: [{ name: 'Sitaram Update Package', extensions: ['zip'] }]
    });
    if (picked.canceled || !picked.filePaths[0]) return { ok: false, canceled: true };

    const zipPath = picked.filePaths[0];
    const stage = path.join(os.tmpdir(), `SitaramDairyUpdate-${Date.now()}`);
    try {
      fs.mkdirSync(stage, { recursive: true });
      const psQuote = value => `'${String(value).replace(/'/g, "''")}'`;
      const command = `Expand-Archive -LiteralPath ${psQuote(zipPath)} -DestinationPath ${psQuote(stage)} -Force`;
      await new Promise((resolve, reject) => {
        const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', command], { windowsHide: true });
        let err = ''; child.stderr.on('data', d => err += d.toString());
        child.on('error', reject); child.on('close', code => code === 0 ? resolve() : reject(new Error(err || `ZIP extract failed (${code})`)));
      });
      // Search a few archive levels so ZIPs with a wrapper folder also work.
      const findManifestFiles = (directory, depth = 0) => {
        if (depth > 4) return [];
        const found = [];
        for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
          const fullPath = path.join(directory, entry.name);
          if (entry.isFile() && entry.name.toLowerCase() === 'manifest.json') found.push(fullPath);
          else if (entry.isDirectory()) found.push(...findManifestFiles(fullPath, depth + 1));
        }
        return found;
      };
      const manifestFiles = findManifestFiles(stage);
      if (manifestFiles.length === 0) {
        const topItems = fs.readdirSync(stage).slice(0, 15).join(', ') || '(empty ZIP)';
        throw new Error(`manifest.json नहीं मिला। ZIP में मिले items: ${topItems}. कृपया GitHub Release से Sitaram-Dairy-Genius-Update-X.Y.Z.zip चुनें; Source code ZIP या Setup EXE नहीं।`);
      }
      if (manifestFiles.length > 1) throw new Error('ZIP में एक से अधिक manifest.json मिले। सही Sitaram Update ZIP चुनें।');
      const manifestPath = manifestFiles[0];
      const packageRoot = path.dirname(manifestPath);
      const manifestText = fs.readFileSync(manifestPath, 'utf8').replace(/^\uFEFF/, '');
      const manifest = JSON.parse(manifestText);
      if (manifest.format !== 'sitaram-dairy-update' || manifest.formatVersion !== 1 || manifest.appId !== 'in.sitaramdairy.genius') throw new Error('यह Update ZIP इस ऐप के लिए मान्य नहीं है।');
      if (!/^\d+\.\d+\.\d+$/.test(String(manifest.version || ''))) throw new Error('Update ZIP में सही version नहीं है।');
      if (typeof manifest.installer !== 'string' || path.basename(manifest.installer) !== manifest.installer || !manifest.installer.toLowerCase().endsWith('.exe')) throw new Error('Installer filename मान्य नहीं है।');
      const packageRootResolved = path.resolve(packageRoot);
      const installerPath = path.resolve(packageRootResolved, manifest.installer);
      if (!installerPath.startsWith(packageRootResolved + path.sep)) throw new Error('Installer path ZIP सीमा से बाहर है।');
      if (!fs.existsSync(installerPath)) throw new Error('ZIP में Installer EXE नहीं मिली।');
      const actualHash = crypto.createHash('sha256').update(fs.readFileSync(installerPath)).digest('hex');
      if (!/^[a-f0-9]{64}$/i.test(String(manifest.sha256 || '')) || actualHash.toLowerCase() !== manifest.sha256.toLowerCase()) throw new Error('Installer की SHA-256 जाँच असफल। ZIP खराब या बदली हुई हो सकती है।');
      const backupPath = createPreUpdateBackup();
      if (!backupPath) throw new Error('डेटा Backup नहीं बन पाया। Update रोक दिया गया।');
      const child = spawn(installerPath, [], { detached: true, stdio: 'ignore', windowsHide: false });
      child.unref();
      setTimeout(() => app.quit(), 700);
      return { ok: true, version: manifest.version, backupPath, message: `Version ${manifest.version} का Installer शुरू किया जा रहा है।` };
    } catch (err) {
      try { fs.rmSync(stage, { recursive: true, force: true }); } catch (_) {}
      return { ok: false, message: err.message };
    }
  });

  ipcMain.handle('dairy:update-check', async () => {
    if (!app.isPackaged) return { ok: false, message: 'Update check केवल installed Windows app में उपलब्ध है।' };
    try { setupAutoUpdater(); const result = await autoUpdater.checkForUpdates(); return { ok: true, updateInfo: result && result.updateInfo }; }
    catch (err) { sendUpdateStatus({ state: 'error', message: err.message }); return { ok: false, message: err.message }; }
  });

  ipcMain.handle('dairy:update-download', async () => {
    if (!app.isPackaged) return { ok: false, message: 'यह सुविधा installed app में उपलब्ध है।' };
    try { await autoUpdater.downloadUpdate(); return { ok: true }; }
    catch (err) { sendUpdateStatus({ state: 'error', message: err.message }); return { ok: false, message: err.message }; }
  });

  ipcMain.handle('dairy:update-install', () => {
    try {
      createPreUpdateBackup();
      autoUpdater.quitAndInstall(false, true);
      return { ok: true };
    } catch (err) { return { ok: false, message: `Backup नहीं बन पाया, इसलिए Update रोका गया: ${err.message}` }; }
  });

  ipcMain.handle('dairy:exportDialog', async (_event, { defaultName, content, filters }) => {
    const res = await dialog.showSaveDialog(mainWindow, {
      defaultPath: path.join(getBackupDir(), defaultName),
      filters: filters || [{ name: 'All Files', extensions: ['*'] }]
    });
    if (res.canceled || !res.filePath) return { ok: false, canceled: true };
    fs.writeFileSync(res.filePath, content, 'utf8');
    return { ok: true, filePath: res.filePath };
  });

  ipcMain.handle('dairy:print', () => {
    if (mainWindow) mainWindow.webContents.print();
  });

  createWindow();
  setupAutoUpdater();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});