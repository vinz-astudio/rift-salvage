// Small headless Chrome driver for game screenshots.
import { spawn } from 'node:child_process'; import fs from 'node:fs';
export const sleep = ms => new Promise(r => setTimeout(r, ms));
// The story of the diner (story.js): the card that is open is closed, and every scene counts as read.
export const QUIET = `(() => { const t = window.RIFT_STORY?._test; if (!t) return false; if (t.cur) t.close(); t.skipAll(); return true; })()`;
let portSeq = 9400 + Math.floor(Math.random() * 300);
export async function open({ out, lang = 'en', width = 390, height = 844, url = 'http://127.0.0.1:8765/', fresh = true, ios = false, args = [] }) {
  const port = portSeq++; fs.mkdirSync(out, { recursive: true });
  let ws, id = 0; const waits = new Map(); const logs = [], handlers = [];
  const send = (method, params = {}, sessionId) => { const n = ++id; ws.send(JSON.stringify({ id: n, method, params, sessionId })); return new Promise(r => waits.set(n, r)); };
  // On a busy CI machine Chrome sometimes never opens its debug port: start it again instead of failing the check.
  let chrome, ver;
  for (let n = 0; n < 3 && !ver; n++) {
    chrome?.kill();
    chrome = spawn(process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', [...(process.env.CHROME ? ['--no-sandbox'] : []), '--headless=new', '--remote-debugging-port=' + port, '--user-data-dir=' + out + '/prof-' + lang + '-' + port + '-' + n, '--mute-audio', '--no-first-run', '--hide-scrollbars', ...args, 'about:blank'], { stdio: 'ignore' });
    for (let i = 0; i < 100 && !ver; i++) { try { ver = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); } catch { await sleep(200); } }
  }
  if (!ver) throw new Error('Chrome did not open its debug port in three starts');
  ws = new WebSocket(ver.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && waits.has(m.id)) { waits.get(m.id)(m.result || m.error); waits.delete(m.id); } if (m.method) handlers.forEach(f => f(m)); if (m.method === 'Runtime.exceptionThrown') logs.push('EXC ' + JSON.stringify(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text)); };
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const s = (m, p) => send(m, p, sessionId);
  await s('Runtime.enable'); await s('Page.enable');
  await s('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
  const js = async expr => { const r = await s('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r?.exceptionDetails) logs.push('JS ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text)); return r?.result?.value; };
  if (ios) {
    await s('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1' });
    await s('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await s('Page.addScriptToEvaluateOnNewDocument', { source: "try { Object.defineProperty(Navigator.prototype, 'vibrate', { value: undefined, configurable: true }); Object.defineProperty(HTMLInputElement.prototype, 'switch', { value: true, configurable: true, writable: true }); } catch (e) {}" });
  }
  // On a busy computer a page takes longer than a fixed wait: what runs next must not meet an empty or half-loaded one.
  const loaded = async () => { for (let i = 0; i < 300; i++) { if ((await s('Runtime.evaluate', { expression: `location.href.startsWith(${JSON.stringify(url)}) && document.readyState === 'complete'`, returnByValue: true }))?.result?.value) return; await sleep(100); } };
  await s('Page.navigate', { url }); await sleep(1500); await loaded();
  if (fresh) await js(`localStorage.clear(); localStorage.setItem('rift_lang_v1', '${lang}'); localStorage.setItem('rift_boss_look_picked', '1')`);
  await s('Page.navigate', { url }); await sleep(2500); await loaded();
  const shot = async (name, clip) => { const r = await s('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { ...clip, scale: 1 } } : {}) }); const f = out + '/' + lang + '-' + name + '.png'; fs.writeFileSync(f, Buffer.from(r.data, 'base64')); return f; };
  const click = async (sel, ms = 900) => { await js(`(document.getElementById(${JSON.stringify(sel)}) || document.querySelector(${JSON.stringify(sel)}))?.click()`); await sleep(ms); };
  // The card of the diner's story (story.js) would lie over a tool that is not about the story: close it, and mark every scene as read.
  const quiet = () => js(QUIET);
  const enter = async () => { for (let i = 0; i < 12 && !await js(`!!document.getElementById('coverScreen')?.classList.contains('hidden')`); i++) await click('btnEnterGame', 2500); await quiet(); await click('closeBossLook', 500); await sleep(800); await quiet(); for (const k of ['guideGo', 'guideSkip', 'guideSkip']) await click(k, 900); await quiet(); };   // the opening card, then 'no guide' pressed twice
  return { s, js, shot, click, enter, quiet, logs, on: f => handlers.push(f), close: () => { try { ws.close(); } catch {} chrome.kill(); } };
}
