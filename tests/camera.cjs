// Run from the game root: node tests/camera.cjs
// One permission request per launch, and no picture before its size has settled.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const noop = () => {}, els = {}, log = [];
let asked = 0, now = 0, timers = [];
const track = { enabled: true, readyState: 'live', stop() { this.readyState = 'ended'; } };
const video = { videoWidth: 0, videoHeight: 0, style: {}, dataset: {}, play: async () => {}, pause: noop, classList: { add: () => log.push('show ' + video.videoWidth), remove: () => log.push('hide') } };
const get = id => id === 'camVideo' ? video : els[id] ??= { classList: { contains: () => false, toggle: noop, add: noop, remove: noop }, style: {}, dataset: {}, querySelectorAll: () => [], setAttribute: noop, addEventListener: noop, appendChild: noop };
let deny = false;
const c = vm.createContext({
  window: { addEventListener: noop }, console, performance: { now: () => now },
  navigator: { userAgent: '', mediaDevices: { getUserMedia: async () => { asked++; if (deny) throw Error('denied'); track.readyState = 'live'; return { getVideoTracks: () => [track], getTracks: () => [track] }; } } },
  document: { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: noop, activeElement: null },
  localStorage: { getItem: noop, setItem: noop }, setTimeout: f => timers.push(f), clearTimeout: noop, setInterval: noop, requestAnimationFrame: noop, cancelAnimationFrame: noop
});
for (const f of ['data', 'items-extra', 'recipes-ur', 'feedback', 'app']) vm.runInContext(fs.readFileSync(f + '.js', 'utf8'), c, { filename: f + '.js' });
const flush = async () => { for (let i = 0; i < 8; i++) await null; };
const pass = async ms => { for (let t = 0; t < ms; t += 40) { now += 40; const q = timers; timers = []; q.forEach(f => f()); await flush(); } };
const go = async id => { get(id).onclick(); await flush(); };
(async () => {
  await go('btnModeAR'); video.videoWidth = 640; video.videoHeight = 480; await pass(120);
  assert(!log.some(x => x.startsWith('show')), 'the small first picture must stay hidden');
  video.videoWidth = 1920; video.videoHeight = 1080; await pass(400);
  assert.deepEqual(log.filter(x => x.startsWith('show')), ['show 1920']);
  for (let i = 0; i < 5; i++) { await go('btnModeRest'); assert.equal(track.enabled, false); await go('btnModeAR'); await pass(400); assert.equal(track.enabled, true); }
  assert.equal(asked, 1, 'permission asked ' + asked + ' times');
  assert.equal(log.filter(x => x.startsWith('show')).length, 6);
  await go('btnModeRest'); await go('btnModeAR'); await go('btnModeRest'); await pass(600);   // leaving while it opens
  assert.equal(track.enabled, false); assert.equal(log.at(-1), 'hide');
  track.readyState = 'ended'; await go('btnModeAR'); await pass(400); assert.equal(asked, 2);   // only a dead stream asks again
  await go('btnModeRest'); track.readyState = 'ended'; deny = true; await go('btnModeAR'); await pass(400);
  assert.equal(els.btnRetryCam.style.display, 'inline-flex');
  console.log('Camera passed');
})().catch(e => { console.error(e); process.exitCode = 1; });
