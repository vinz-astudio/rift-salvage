// Pull player feedback from Firestore (`feedback` collection) into Obsidian Vault markdown
// for GM review and AI consumption.
// Usage:
//   node tools/pull-feedback.mjs [--json] [--out <markdown-path>]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const PROJECT_ID = 'rift-salvage';
const DEFAULT_OUT = 'C:/Users/vizen/Desktop/Obsidian Brain/2nd Brain/Projects/废土次元餐厅/玩家反馈收件箱.md';
const MANUAL_MARKER = '<!-- manual-notes -->';

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const outIdx = args.indexOf('--out');
const outPath = outIdx >= 0 && args[outIdx + 1] ? path.resolve(args[outIdx + 1]) : path.resolve(DEFAULT_OUT);
const imgDir = path.join(path.dirname(outPath), 'feedback-images');

function findFirebaseAuthModule() {
  const npxRoot = path.join(process.env.LOCALAPPDATA || '', 'npm-cache', '_npx');
  if (fs.existsSync(npxRoot)) {
    for (const dir of fs.readdirSync(npxRoot)) {
      const candidate = path.join(npxRoot, dir, 'node_modules', 'firebase-tools', 'lib', 'auth.js');
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  const globalCandidate = path.join(process.env.APPDATA || '', 'npm', 'node_modules', 'firebase-tools', 'lib', 'auth.js');
  if (fs.existsSync(globalCandidate)) return globalCandidate;
  throw new Error('Could not locate firebase-tools/lib/auth.js in npx cache or global npm.');
}

async function getAccessToken() {
  const cfgPath = path.join(process.env.USERPROFILE || '', '.config', 'configstore', 'firebase-tools.json');
  if (!fs.existsSync(cfgPath)) throw new Error('firebase-tools.json not found. Please log in with firebase login.');
  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  const refresh = cfg.tokens?.refresh_token;
  if (!refresh) throw new Error('No refresh_token in firebase-tools.json.');
  const auth = require(findFirebaseAuthModule());
  const tok = await auth.getAccessToken(refresh, cfg.tokens?.scopes || []);
  if (!tok?.access_token) throw new Error('Failed to refresh Firebase access token.');
  return tok.access_token;
}

const fieldStr = f => f?.stringValue ?? '';
const fieldInt = f => Number(f?.integerValue ?? f?.doubleValue ?? 0);
const fieldMs = f => f?.timestampValue ? Date.parse(f.timestampValue) || 0 : fieldInt(f);

function parseDoc(doc) {
  const id = doc.name.split('/').pop();
  const f = doc.fields || {};
  return {
    id,
    kind: fieldStr(f.kind) || 'bug',
    text: fieldStr(f.text),
    image: fieldStr(f.image),
    from: fieldStr(f.from),
    fromCode: fieldStr(f.fromCode),
    fromName: fieldStr(f.fromName) || '匿名店长',
    diner: fieldStr(f.diner),
    version: fieldStr(f.version) || '?',
    lang: fieldStr(f.lang) || 'zh',
    floor: fieldInt(f.floor),
    rep: fieldInt(f.rep),
    ua: fieldStr(f.ua),
    status: fieldStr(f.status) || 'new',
    at: fieldMs(f.at),
    doneAt: fieldMs(f.doneAt)
  };
}

async function fetchAllFeedback(token) {
  const base = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/feedback`;
  const items = [];
  let pageToken = '';
  do {
    const url = new URL(base);
    url.searchParams.set('pageSize', '200');
    if (pageToken) url.searchParams.set('pageToken', pageToken);
    const res = await fetch(url, { headers: { Authorization: 'Bearer ' + token } });
    if (res.status === 404) return [];
    if (!res.ok) throw new Error(`Firestore list failed: ${res.status} ${await res.text()}`);
    const data = await res.json();
    for (const doc of data.documents || []) items.push(parseDoc(doc));
    pageToken = data.nextPageToken || '';
  } while (pageToken);
  return items.sort((a, b) => b.at - a.at);
}

function saveImage(item) {
  if (!item.image) return '';
  const m = item.image.match(/^data:image\/(jpeg|webp|png);base64,([A-Za-z0-9+/=]+)$/);
  if (!m) return '';
  const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
  const file = path.join(imgDir, `${item.id.replace(/[^\w-]/g, '_')}.${ext}`);
  fs.mkdirSync(imgDir, { recursive: true });
  if (!fs.existsSync(file)) fs.writeFileSync(file, Buffer.from(m[2], 'base64'));
  return path.relative(path.dirname(outPath), file).replaceAll('\\', '/');
}

const fmtTime = ms => {
  if (!ms) return '未知时间';
  const d = new Date(ms + 8 * 3600000);
  return d.toISOString().slice(0, 16).replace('T', ' ') + ' UTC+8';
};

const GROUPS = [
  ['bug', '🐛 发现 Bug'],
  ['idea', '💡 提供建议'],
  ['wish', '🌟 愿望清单']
];
const STATUS_LBL = { new: '新', read: '已读', done: '已处理' };

function renderMarkdown(items, manualSection) {
  const counts = { total: items.length, new: 0, read: 0, done: 0, bug: 0, idea: 0, wish: 0 };
  for (const x of items) {
    counts[x.status] = (counts[x.status] || 0) + 1;
    counts[x.kind] = (counts[x.kind] || 0) + 1;
  }
  const now = fmtTime(Date.now());
  const lines = [
    '# 玩家反馈收件箱',
    '',
    `> 由 \`tools/pull-feedback.mjs\` 自动同步自 Firestore \`feedback\` 集合（最近同步：${now}）。`,
    `> 总计 **${counts.total}** 条 · 新 **${counts.new}** · 已读 **${counts.read}** · 已处理 **${counts.done}**（Bug ${counts.bug} / 建议 ${counts.idea} / 愿望 ${counts.wish}）。`,
    ''
  ];
  for (const [kind, heading] of GROUPS) {
    const group = items.filter(x => x.kind === kind);
    lines.push(`## ${heading}（${group.length}）`, '');
    if (!group.length) {
      lines.push('- （暂无）', '');
      continue;
    }
    for (const item of group) {
      const imgRel = saveImage(item);
      const who = `${item.fromName}${item.fromCode ? `（ID ${item.fromCode}）` : ''}`;
      const diner = item.diner ? ` · ${item.diner}` : '';
      lines.push(`### [${STATUS_LBL[item.status] || item.status}] ${who}${diner}`);
      lines.push(`- **时间**：${fmtTime(item.at)} · **版本**：v${item.version} · **扩建**：Lv.${item.floor + 1} · **名声**：${item.rep} · **语言**：${item.lang} · **ID**：\`${item.id}\``);
      if (item.ua) lines.push(`- **设备**：\`${item.ua}\``);
      lines.push(`- **内容**：${item.text.replace(/\r?\n/g, '\n  ')}`);
      if (imgRel) lines.push(`- **截图**：![反馈截图](${imgRel})`);
      lines.push('');
    }
  }
  lines.push(MANUAL_MARKER);
  lines.push(manualSection || '\n## 人工备注\n\n- （此标记以下内容在自动同步时会完整保留）\n');
  return lines.join('\n').trimEnd() + '\n';
}

(async () => {
  const token = await getAccessToken();
  const items = await fetchAllFeedback(token);
  let manualSection = '';
  if (fs.existsSync(outPath)) {
    const prev = fs.readFileSync(outPath, 'utf8');
    const idx = prev.indexOf(MANUAL_MARKER);
    if (idx >= 0) manualSection = prev.slice(idx + MANUAL_MARKER.length);
  }
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, renderMarkdown(items, manualSection), 'utf8');
  const summary = {
    out: outPath,
    total: items.length,
    new: items.filter(x => x.status === 'new').length,
    bug: items.filter(x => x.kind === 'bug').length,
    idea: items.filter(x => x.kind === 'idea').length,
    wish: items.filter(x => x.kind === 'wish').length
  };
  if (asJson) console.log(JSON.stringify({ ...summary, items: items.map(({ image, ...rest }) => ({ ...rest, hasImage: !!image })) }, null, 2));
  else console.log(`Synced ${summary.total} feedback item(s) (new: ${summary.new}, bug: ${summary.bug}, idea: ${summary.idea}, wish: ${summary.wish}) -> ${summary.out}`);
})().catch(err => {
  console.error('pull-feedback failed:', err.message || err);
  process.exit(1);
});
