const { ipcRenderer: ipc } = require('electron');
const inv = (c, ...a) => ipc.invoke(c, ...a);
const handlers = new Map();
ipc.on('proc', (_, id, ch, v) => { const h = handlers.get(id); if (!h) return; (h[ch] || []).forEach(f => { try { f(v); } catch (e) { console.error(e); } }); if (ch === 'exit') handlers.delete(id); });
function mk(id) {
  const h = { stdout: [], stderr: [], error: [], exit: [] }; handlers.set(id, h);
  const em = ch => ({ on: (ev, f) => { if (ev === 'data') h[ch].push(f); } });
  return {
    pid: id, stdout: em('stdout'), stderr: em('stderr'),
    stdin: { write: d => inv('proc.write', id, d) },
    on: (ev, f) => { if (h[ev]) h[ev].push(f); },
    kill: () => inv('proc.kill', id)
  };
}
const noop = async () => true;
const desktop = {
  fs: { readFile: (p, e) => inv('fs.readFile', p, e), writeFile: (p, d, e) => inv('fs.writeFile', p, d, e), stat: p => inv('fs.stat', p), mkdir: (p, o) => inv('fs.mkdir', p, o), rm: (p, o) => inv('fs.rm', p, o) },
  childProcess: {
    exec: (c, o) => inv('exec', c, o),
    spawn: (c, a) => { const h = { stdout: [], stderr: [], error: [], exit: [] }; const pend = inv('spawn', c, a).then(id => { handlers.set(id, h); return id; });
      return { stdout: { on: (e, f) => e === 'data' && h.stdout.push(f) }, stderr: { on: (e, f) => e === 'data' && h.stderr.push(f) },
        stdin: { write: async d => inv('proc.write', await pend, d) }, on: (ev, f) => h[ev] && h[ev].push(f), kill: async () => inv('proc.kill', await pend) }; }
  },
  os: { platform: () => inv('os.platform'), homedir: () => inv('os.homedir') },
  shell: { openPath: p => inv('shell.openPath', p) },
  permissions: { state: async k => (k ? 'denied' : { 'full-access': 'granted' }), request: noop, manage: noop },
  window: { show: () => inv('win.show'), setOptions: noop },
  app: { dock: { setIcon: noop } },
  Menu: { setApplicationMenu: noop },
  install: { state: async () => 'installed', open: noop, request: noop },
  notification: { show: async o => { new Notification('Voxa', { body: o.body, silent: true }); return true; } }
};
if (process.platform === 'darwin') {
  const holdFns = [];
  ipc.on('hold', (_, ev) => holdFns.forEach(f => { try { f(ev); } catch (e) { console.error(e); } }));
  desktop.hold = { start: (codes, lock) => inv('hold.start', codes, lock), stop: () => inv('hold.stop'), on: f => holdFns.push(f) };
  desktop.mac = { perms: () => inv('mac.perms'), askMic: () => inv('mac.askMic'), askAx: () => inv('mac.askAx'), askScreen: () => inv('mac.askScreen'), paste: (t, enter) => inv('mac.paste', t, enter), copySelection: () => inv('mac.copySelection') };
  desktop.overlay = { state: s => ipc.send('overlay.state', s), level: v => ipc.send('overlay.level', v) };
  window.addEventListener('DOMContentLoaded', () => document.documentElement.classList.add('mac'));
}
ipc.on('nav', (_, v) => { const b = document.querySelector('[data-v="' + v + '"]'); if (b) b.click(); });
window.claude = { use: async name => { if (name === 'desktop') return desktop; throw new Error('not available'); } };
