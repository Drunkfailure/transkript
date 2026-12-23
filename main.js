const { app, BrowserWindow, Tray, Menu, ipcMain, shell, nativeImage, systemPreferences, clipboard, screen, session, desktopCapturer, Notification } = require('electron');
const path = require('path'), fs = require('fs'), os = require('os'), cp = require('child_process');
if (!app.requestSingleInstanceLock()) { app.quit(); return; }
const MAC = process.platform === 'darwin', WIN = process.platform === 'win32';
let win, tray, overlay, quitting = false;
const procs = new Map(); let pid = 0;

if (MAC) process.env.PATH = ['/opt/homebrew/bin', '/usr/local/bin', process.env.PATH].join(':');

function show() { if (!win) return; if (MAC && app.dock) app.dock.show(); win.show(); win.focus(); }
app.on('second-instance', show);
app.on('activate', show);

function macMenu() {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'Transkript', submenu: [
      { role: 'about' }, { type: 'separator' },
      { label: 'Settings…', accelerator: 'Cmd+,', click: () => { show(); win.webContents.send('nav', 'settings'); } },
      { type: 'separator' }, { role: 'hide' }, { role: 'hideOthers' }, { role: 'unhide' }, { type: 'separator' },
      { label: 'Quit Transkript', accelerator: 'Cmd+Q', click: () => { quitting = true; app.quit(); } }
    ] },
    { role: 'editMenu' },
    { label: 'View', submenu: [{ role: 'reload' }, { role: 'toggleDevTools' }, { type: 'separator' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }] },
    { role: 'windowMenu' }
  ]));
}

function makeOverlay() {
  overlay = new BrowserWindow({
    width: 168, height: 46, frame: false, transparent: true, resizable: false, movable: false, focusable: false,
    skipTaskbar: true, hasShadow: false, alwaysOnTop: true, show: false, type: MAC ? 'panel' : undefined,
    webPreferences: { nodeIntegration: true, contextIsolation: false }
  });
  overlay.setIgnoreMouseEvents(true);
  overlay.setAlwaysOnTop(true, 'screen-saver');
  overlay.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  overlay.loadFile(path.join(__dirname, 'overlay.html'));
}
function placeOverlay() {
  const wa = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea, [w, h] = overlay.getSize();
  overlay.setPosition(Math.round(wa.x + (wa.width - w) / 2), Math.round(wa.y + wa.height - h - 24));
}

app.whenReady().then(() => {
  const opts = {
    width: 1040, height: 720, minWidth: 380, minHeight: 560, title: 'Transkript', backgroundColor: '#0b0a0b',
    icon: path.join(__dirname, 'tray.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: false, nodeIntegration: false, sandbox: false }
  };
  if (MAC) Object.assign(opts, { titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 18, y: 20 } });
  else opts.autoHideMenuBar = true;
  win = new BrowserWindow(opts);
  if (MAC) macMenu(); else win.setMenu(null);
  session.defaultSession.setPermissionRequestHandler((_, perm, cb) => cb(['media', 'display-capture', 'notifications', 'clipboard-read'].includes(perm)));
  try {
    session.defaultSession.setDisplayMediaRequestHandler((req, cb) => {
      desktopCapturer.getSources({ types: ['screen'] }).then(sources => {
        const s = sources.find(x => x.display_id && String(x.display_id) === String(screen.getPrimaryDisplay().id)) || sources[0];
        if (!s) return cb({});
        cb({ video: s, audio: req.audioRequested ? 'loopback' : undefined });
      }).catch(() => cb({}));
    }, undefined);
  } catch (e) { console.warn('display media handler unavailable:', e.message); }
  win.loadFile(path.join(__dirname, 'index.html'));
  win.on('close', e => { if (!quitting) { e.preventDefault(); win.hide(); if (MAC && app.dock) app.dock.hide(); } });

  const trayImg = MAC ? nativeImage.createFromPath(path.join(__dirname, 'trayTemplate.png')) : nativeImage.createFromPath(path.join(__dirname, 'tray.png'));
  if (MAC) trayImg.setTemplateImage(true);
  tray = new Tray(trayImg);
  tray.setToolTip('Transkript — hold your talk key to dictate');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Open Transkript', click: show },
    { label: 'Quit', click: () => { quitting = true; app.quit(); } }
  ]));
  if (!MAC) tray.on('click', show);
  if (MAC) {
    if (!app.isPackaged && app.dock) app.dock.setIcon(path.join(__dirname, 'build/icon-mac.png'));
    makeOverlay(); systemPreferences.askForMediaAccess('microphone').catch(() => {});
  }
});

app.on('before-quit', () => { quitting = true; stopHook(); stopSlideCapture(); clearInterval(meetPoll); for (const p of procs.values()) { try { p.kill(); } catch {} } });
app.on('window-all-closed', () => {});

const norm = p => p.replace(/^~/, os.homedir());
ipcMain.handle('fs.readFile', async (_, p, enc) => { const b = await fs.promises.readFile(norm(p)); return enc ? b.toString('utf8') : new Uint8Array(b); });
ipcMain.handle('fs.writeFile', async (_, p, d, enc) => { await fs.promises.writeFile(norm(p), typeof d === 'string' ? d : Buffer.from(d), enc || undefined); return true; });
ipcMain.handle('fs.appendFile', async (_, p, d) => { await fs.promises.appendFile(norm(p), Buffer.from(d)); return true; });
ipcMain.handle('fs.stat', async (_, p) => { const s = await fs.promises.stat(norm(p)); return { size: s.size, mtimeMs: s.mtimeMs }; });
ipcMain.handle('fs.mkdir', async (_, p, o) => { await fs.promises.mkdir(norm(p), o); return true; });
ipcMain.handle('fs.rm', async (_, p, o) => { await fs.promises.rm(norm(p), { force: true, ...(o || {}) }); return true; });
ipcMain.handle('os.platform', () => WIN ? 'win32' : process.platform);
ipcMain.handle('os.homedir', () => os.homedir());
ipcMain.handle('shell.openPath', async (_, p) => { const r = await shell.openPath(norm(p)); if (r) throw new Error(r); return true; });
ipcMain.handle('win.show', () => { show(); return true; });
ipcMain.handle('exec', (_, cmd, o) => new Promise(res => {
  cp.exec(cmd, { timeout: (o && o.timeout) || 60000, windowsHide: true, maxBuffer: 64 * 1024 * 1024 }, (err, stdout, stderr) => {
    res({ stdout: stdout || '', stderr: stderr || '', code: err ? (typeof err.code === 'number' ? err.code : 1) : 0 });
  });
}));
ipcMain.handle('spawn', (e, cmd, args) => {
  const id = ++pid, wc = e.sender;
  const p = cp.spawn(cmd, args || [], { windowsHide: true });
  procs.set(id, p);
  const send = (ch, v) => { if (!wc.isDestroyed()) wc.send('proc', id, ch, v); };
  p.stdout.setEncoding('utf8'); p.stderr.setEncoding('utf8');
  p.stdout.on('data', c => send('stdout', c)); p.stderr.on('data', c => send('stderr', c));
  p.on('error', er => send('error', er.message));
  p.on('exit', c => { procs.delete(id); send('exit', c); });
  return id;
});
ipcMain.handle('proc.write', (_, id, d) => { const p = procs.get(id); if (p && p.stdin.writable) p.stdin.write(d); return true; });
ipcMain.handle('proc.kill', (_, id) => { const p = procs.get(id); if (p) { try { p.kill(); } catch {} } return true; });

/* ---------- Leftover pre-rename install ---------- */
function oldAppPath() {
  const cands = MAC
    ? ['/Applications/Voxa.app', path.join(os.homedir(), 'Applications', 'Voxa.app')]
    : [path.join(process.env.LOCALAPPDATA || '', 'Programs', 'voxa')];
  return cands.find(p => p && fs.existsSync(p)) || '';
}
ipcMain.handle('app.oldInstall', () => oldAppPath());
ipcMain.handle('app.removeOldInstall', async () => {
  const p = oldAppPath();
  if (!p) return true;
  try { cp.execFileSync(MAC ? 'pkill' : 'taskkill', MAC ? ['-f', p] : ['/F', '/IM', 'Voxa.exe'], { stdio: 'ignore' }); } catch {}
  await sleep(800);
  await shell.trashItem(p);
  return !fs.existsSync(p);
});

/* ---------- Launch at login ---------- */
ipcMain.handle('app.getLoginItem', () => { try { return !!app.getLoginItemSettings().openAtLogin; } catch { return false; } });
ipcMain.handle('app.setLoginItem', (_, openAtLogin) => { try { app.setLoginItemSettings({ openAtLogin: !!openAtLogin }); return true; } catch { return false; } });

/* ---------- Frontmost app (for per-app auto-style) ---------- */
function execQuick(cmd, args, timeout = 1500) {
  return new Promise(res => cp.execFile(cmd, args, { timeout, windowsHide: true }, (err, out) => res(err ? '' : (out || '').trim())));
}
ipcMain.handle('os.frontApp', async () => {
  try {
    if (MAC) {
      const out = await execQuick('osascript', ['-e', 'tell application "System Events" to set p to first application process whose frontmost is true\nset n to name of p\ntry\nset t to name of front window of p\non error\nset t to ""\nend try\nreturn n & "|||" & t']);
      const [appName = '', title = ''] = out.split('|||');
      return { app: appName.trim(), title: title.trim() };
    }
    if (WIN) {
      const ps = 'Add-Type -MemberDefinition \'[DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow(); [DllImport("user32.dll")] public static extern int GetWindowThreadProcessId(IntPtr h, out int pid);\' -Name FG -Namespace T; $h=[T.FG]::GetForegroundWindow(); $p=0; [void][T.FG]::GetWindowThreadProcessId($h,[ref]$p); $pr=Get-Process -Id $p -EA SilentlyContinue; if($pr){ Write-Output ($pr.ProcessName+"|||"+$pr.MainWindowTitle) }';
      const out = await execQuick('powershell', ['-NoProfile', '-Command', ps], 2500);
      const [appName = '', title = ''] = out.split('|||');
      return { app: appName.trim(), title: title.trim() };
    }
  } catch {}
  return { app: '', title: '' };
});

/* ---------- Auto-detect meetings ---------- */
let meetPoll = null, meetAuto = true, meetActive = false;
const meetCooldown = new Map();
async function checkMeeting() {
  if (!meetAuto || meetActive || !win || win.isDestroyed()) return;
  let found = null;
  try {
    if (MAC) {
      const ps = await execQuick('ps', ['-eo', 'comm'], 1500);
      if (/CptHost|zoom\.us/i.test(ps)) {
        const z = await execQuick('osascript', ['-e', 'tell application "System Events" to if exists process "zoom.us" then return name of every window of process "zoom.us"'], 1200);
        if (/Zoom Meeting/i.test(z)) found = { key: 'zoom', app: 'Zoom', title: 'Zoom Meeting' };
      }
      if (!found && /Microsoft Teams/i.test(ps)) {
        const t = await execQuick('osascript', ['-e', 'tell application "System Events" to if exists process "Microsoft Teams" then return name of every window of process "Microsoft Teams"'], 1200);
        if (/Meeting|Call/i.test(t)) found = { key: 'teams', app: 'Microsoft Teams', title: 'Teams Meeting' };
      }
      if (!found && /FaceTime/i.test(ps)) {
        const f = await execQuick('osascript', ['-e', 'tell application "System Events" to if exists process "FaceTime" then return count of windows of process "FaceTime"'], 1200);
        if (Number(f) > 0) found = { key: 'facetime', app: 'FaceTime', title: 'FaceTime Call' };
      }
      if (!found) {
        const script = 'set res to ""\nrepeat with b in {"Google Chrome","Arc","Brave Browser","Safari"}\nif application b is running then\ntry\ntell application b\nif b is "Safari" then\nset u to URL of current tab of front window\nelse\nset u to URL of active tab of front window\nend if\nif u contains "meet.google.com/" or u contains "zoom.us/j/" or u contains "teams.microsoft.com" then set res to u\nend tell\nend try\nend if\nend repeat\nreturn res';
        const url = await execQuick('osascript', ['-e', script], 1500);
        if (url.includes('meet.google.com/')) found = { key: 'gmeet', app: 'Google Meet', title: 'Google Meet' };
        else if (url.includes('zoom.us/j/')) found = { key: 'zoomweb', app: 'Zoom', title: 'Zoom Meeting' };
        else if (url.includes('teams.microsoft.com')) found = { key: 'teamsweb', app: 'Microsoft Teams', title: 'Teams Meeting' };
      }
    } else if (WIN) {
      const ps = 'Get-Process | Where-Object {$_.MainWindowTitle} | ForEach-Object {$_.ProcessName + "|||" + $_.MainWindowTitle}';
      const out = await execQuick('powershell', ['-NoProfile', '-Command', ps], 2500);
      for (const line of out.split('\n')) {
        if (/Google Meet/i.test(line)) { found = { key: 'gmeet', app: 'Google Meet', title: 'Google Meet' }; break; }
        if (/Zoom Meeting/i.test(line)) { found = { key: 'zoom', app: 'Zoom', title: 'Zoom Meeting' }; break; }
        if (/Microsoft Teams/i.test(line) && /Meeting|Call/i.test(line)) { found = { key: 'teams', app: 'Microsoft Teams', title: 'Teams Meeting' }; break; }
        if (/Huddle/i.test(line) && /slack/i.test(line)) { found = { key: 'huddle', app: 'Slack Huddle', title: 'Slack Huddle' }; break; }
      }
    }
  } catch {}
  if (!found) return;
  const now = Date.now();
  if (now - (meetCooldown.get(found.key) || 0) < 30 * 60 * 1000) return;
  meetCooldown.set(found.key, now);
  if (!win.isDestroyed()) win.webContents.send('meet-detected', found);
  try {
    const n = new Notification({ title: `Meeting detected (${found.app})`, body: 'Click to start recording and summarizing in Transkript.' });
    n.on('click', () => { show(); if (win && !win.isDestroyed()) win.webContents.send('meet-start', found); });
    n.show();
  } catch {}
}
ipcMain.handle('meet.setAutoDetect', (_, on) => {
  meetAuto = !!on;
  clearInterval(meetPoll);
  if (meetAuto) meetPoll = setInterval(checkMeeting, 5000);
  return true;
});
ipcMain.handle('meet.setActive', (_, on) => { meetActive = !!on; return true; });

/* ---------- Slide capture during meetings ---------- */
let slideTimer = null, slideList = [], slidePrev = null, slideDir = '', slideT0 = 0;
function stopSlideCapture() { clearInterval(slideTimer); slideTimer = null; slidePrev = null; }
function diffRatio(a, b) {
  if (!a || !b || a.length !== b.length) return 1;
  let diff = 0;
  for (let i = 0; i < a.length; i += 4) {
    const d = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
    if (d > 48) diff++;
  }
  return diff / (a.length / 4);
}
async function grabSlide() {
  if (!slideDir) return;
  try {
    if (MAC && systemPreferences.getMediaAccessStatus('screen') !== 'granted') return;
    const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 960, height: 540 } });
    const s = sources.find(x => x.display_id && String(x.display_id) === String(screen.getPrimaryDisplay().id)) || sources[0];
    if (!s || s.thumbnail.isEmpty()) return;
    const small = s.thumbnail.resize({ width: 32, height: 18 }).toBitmap();
    if (slidePrev && diffRatio(small, slidePrev) < 0.12) return;
    slidePrev = small;
    const idx = slideList.length + 1;
    const file = path.join(slideDir, `slide-${idx}.jpg`);
    await fs.promises.writeFile(file, s.thumbnail.toJPEG(78));
    slideList.push({ t: Math.round((Date.now() - slideT0) / 1000), file });
  } catch {}
}
ipcMain.handle('meet.slidesStart', async (_, meetingId, dataDir) => {
  stopSlideCapture();
  slideList = []; slideT0 = Date.now();
  slideDir = path.join(norm(dataDir), 'meetings', String(meetingId));
  await fs.promises.mkdir(slideDir, { recursive: true });
  grabSlide();
  slideTimer = setInterval(grabSlide, 8000);
  return true;
});
ipcMain.handle('meet.slidesStop', () => { stopSlideCapture(); const out = [...slideList]; slideList = []; slideDir = ''; return out; });

/* ---------- Audio speaker diarization (sherpa-onnx) ---------- */
ipcMain.handle('meet.diarize', async (_, wavPath, modelsDir) => {
  try {
    const { diarizeWav } = require('./diarize');
    const segs = await diarizeWav(norm(wavPath), norm(modelsDir));
    return { ok: true, segs };
  } catch (e) {
    return { ok: false, err: e.message || String(e) };
  }
});

/* ---------- macOS: permissions ---------- */
const axOk = () => !MAC || systemPreferences.isTrustedAccessibilityClient(false);
ipcMain.handle('mac.perms', () => ({ mic: MAC ? systemPreferences.getMediaAccessStatus('microphone') : 'granted', ax: axOk() ? 'granted' : 'denied', screen: MAC ? systemPreferences.getMediaAccessStatus('screen') : 'granted' }));
ipcMain.handle('mac.askMic', async () => {
  if (systemPreferences.getMediaAccessStatus('microphone') === 'denied') shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone');
  return systemPreferences.askForMediaAccess('microphone');
});
ipcMain.handle('mac.askAx', () => {
  if (!systemPreferences.isTrustedAccessibilityClient(true)) shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility');
  return axOk();
});
ipcMain.handle('mac.askScreen', async () => {
  if (!MAC) return 'granted';
  if (systemPreferences.getMediaAccessStatus('screen') !== 'granted') shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture');
  return systemPreferences.getMediaAccessStatus('screen');
});

/* ---------- macOS: global hold-to-talk key ---------- */
let hook = null, hookOn = false, hookSender = null, hookWait = null;
const H = { keys: new Set(), down: new Set(), lock: true, on: false, locked: false, stopNext: false, prevA: false, t0: 0, lastTap: -1e9, safety: null };
function uio() { if (!hook) hook = require('uiohook-napi'); return hook; }
function codeToKey(c) {
  const K = uio().UiohookKey, m = /^(Control|Alt|Shift|Meta)(Left|Right)$/.exec(c);
  if (m) { const b = m[1] === 'Control' ? 'Ctrl' : m[1]; return K[m[2] === 'Right' ? b + 'Right' : b]; }
  let x;
  if ((x = /^Key([A-Z])$/.exec(c))) return K[x[1]];
  if ((x = /^Digit(\d)$/.exec(c))) return K[x[1]];
  return K[c];
}
const emit = ev => { if (hookSender && !hookSender.isDestroyed()) hookSender.send('hold', ev); };
function fin() { emit('UP'); H.on = H.locked = H.stopNext = false; clearTimeout(H.safety); }
function evaluate() {
  const a = H.keys.size > 0 && [...H.keys].every(k => H.down.has(k)), now = Date.now();
  if (a && !H.prevA) {
    if (H.locked) H.stopNext = true;
    else { H.on = true; H.t0 = now; emit('DOWN'); clearTimeout(H.safety); H.safety = setTimeout(() => { if (H.on) fin(); }, 600000); }
  } else if (!a && H.prevA) {
    if (H.locked) { if (H.stopNext) fin(); }
    else if (H.on) {
      const held = now - H.t0;
      if (H.lock && held < 300 && now - H.lastTap < 700) { H.locked = true; H.lastTap = -1e9; emit('LOCKED'); }
      else { if (held < 300) H.lastTap = now; fin(); }
    }
  }
  H.prevA = a;
}
function onKeyDown(e) {
  if (H.keys.has(e.keycode)) { H.down.add(e.keycode); evaluate(); return; }
  if (H.on && !H.locked && Date.now() - H.t0 < 1500) { H.on = false; H.prevA = false; H.down.clear(); clearTimeout(H.safety); emit('CANCEL'); }
}
function onKeyUp(e) { if (H.keys.has(e.keycode)) { H.down.delete(e.keycode); evaluate(); } }
function startHook() {
  const { uIOhook } = uio();
  if (hookOn) return true;
  if (!axOk()) return false;
  uIOhook.on('keydown', onKeyDown); uIOhook.on('keyup', onKeyUp);
  uIOhook.start(); hookOn = true; return true;
}
function stopHook() {
  clearInterval(hookWait); hookWait = null;
  if (!hookOn) return;
  const { uIOhook } = uio();
  uIOhook.removeListener('keydown', onKeyDown); uIOhook.removeListener('keyup', onKeyUp);
  try { uIOhook.stop(); } catch {}
  hookOn = false;
}
ipcMain.handle('hold.start', (e, codes, lock) => {
  hookSender = e.sender;
  const ks = (codes || []).map(codeToKey).filter(k => k != null);
  if (!ks.length) return { ok: false, err: 'unsupported key' };
  H.keys = new Set(ks); H.down.clear(); H.lock = !!lock; H.on = H.locked = H.stopNext = H.prevA = false;
  try {
    if (startHook()) { emit('ready'); return { ok: true }; }
    clearInterval(hookWait);
    hookWait = setInterval(() => { if (axOk()) { clearInterval(hookWait); hookWait = null; try { startHook(); emit('ready'); } catch (er) { emit('err ' + er.message); } } }, 1500);
    return { ok: false, err: 'accessibility' };
  } catch (er) { return { ok: false, err: er.message }; }
});
ipcMain.handle('hold.stop', () => { stopHook(); H.down.clear(); H.on = H.locked = false; return true; });

/* ---------- macOS: paste and selection via synthetic Cmd+V / Cmd+C ---------- */
const sleep = ms => new Promise(r => setTimeout(r, ms));
function tap(key, mods) { const { uIOhook, UiohookKey: K } = uio(); uIOhook.keyTap(K[key], (mods || []).map(m => K[m])); }
function saveClip() { return clipboard.availableFormats().map(f => ({ f, b: clipboard.readBuffer(f) })).filter(x => x.b.length); }
function restoreClip(saved) {
  if (!saved.length) return;
  const data = {};
  for (const { f, b } of saved) { if (f === 'text/plain') data.text = b.toString('utf8'); else if (f === 'text/html') data.html = b.toString('utf8'); else if (f === 'text/rtf') data.rtf = b.toString('utf8'); }
  if (Object.keys(data).length) clipboard.write(data);
  else { const img = clipboard.readImage(); if (img.isEmpty()) clipboard.writeBuffer(saved[0].f, saved[0].b); }
}
ipcMain.handle('mac.paste', async (_, text, enter) => {
  if (!axOk()) return { ok: false, err: 'Transkript needs Accessibility access to paste. Open Settings → Desktop access.' };
  let saved = [];
  try { saved = saveClip(); } catch {}
  const img = clipboard.readImage();
  clipboard.writeText(text);
  await sleep(30);
  tap('V', ['Meta']);
  if (enter) { await sleep(140); tap('Enter'); }
  setTimeout(() => {
    if (clipboard.readText() !== text) return;
    try { if (!img.isEmpty()) clipboard.writeImage(img); else restoreClip(saved); } catch {}
  }, 900);
  return { ok: true };
});
ipcMain.handle('mac.copySelection', async () => {
  if (!axOk()) return '';
  let saved = [];
  try { saved = saveClip(); } catch {}
  clipboard.clear();
  tap('C', ['Meta']);
  let t = '';
  for (let i = 0; i < 12 && !t; i++) { await sleep(25); t = clipboard.readText(); }
  try { restoreClip(saved); } catch {}
  return t;
});

/* ---------- macOS: floating recording pill ---------- */
let ovState = 'idle';
ipcMain.on('overlay.state', (_, s) => {
  if (!overlay || overlay.isDestroyed()) return;
  if (s !== 'idle' && ovState === 'idle') { placeOverlay(); overlay.showInactive(); }
  ovState = s;
  overlay.webContents.send('state', s);
  if (s === 'idle') setTimeout(() => { if (ovState === 'idle' && !overlay.isDestroyed()) overlay.hide(); }, 220);
});
ipcMain.on('overlay.level', (_, v) => { if (overlay && !overlay.isDestroyed() && ovState === 'rec') overlay.webContents.send('level', v); });
