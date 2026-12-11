import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Assets, withWriteContext } from '../lib/core/index.js';

const PROJECT = '1b951fb2-062e-4d82-856e-bc20ecacd670';
const APPLY = process.argv.includes('--apply');

// 强身份锚定：父角色 canonical 参考图是唯一身份来源；
// age 变体只改年龄，costume 变体只改服装，五官/脸型/肤色/发型/体型一律复刻。
const ANCHOR_AGE = '[PARENT REFERENCE — HARD IDENTITY ANCHOR] The attached parent character reference image is the ONLY source of this person\'s identity. Reproduce her/his EXACT face shape, facial proportions, eyes, eyebrows, nose, mouth, skin tone, hairstyle and body build from that reference image — this must read as the SAME recognizable person, not a similar-looking stranger. Do NOT invent a new face, do NOT beautify or idolize, do NOT change ethnicity or bone structure. Change ONLY the age/life stage; keep the exact same wardrobe style, art style and 16:9 character-sheet layout as the parent reference.\n';
const ANCHOR_COSTUME = '[PARENT REFERENCE — HARD IDENTITY ANCHOR] The attached parent character reference image is the ONLY source of this person\'s identity. Reproduce her/his EXACT face shape, facial proportions, eyes, eyebrows, nose, mouth, skin tone, hairstyle and body build from that reference image — this must read as the SAME recognizable person, not a similar-looking stranger. Do NOT invent a new face, do NOT beautify or idolize, do NOT change ethnicity or bone structure. Change ONLY the outfit; keep the exact same face, hair, age, art style and 16:9 character-sheet layout as the parent reference.\n';

function backup() {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const dir = path.join('data', 'backups', 'variant-anchor-fix-' + stamp);
  fs.mkdirSync(dir, { recursive: true });
  const bdb = new DatabaseSync('data/ic.db');
  bdb.exec(`VACUUM INTO '${path.join(dir, 'ic.db').replace(/'/g, "''")}'`);
  bdb.close();
  return dir;
}

const db = new DatabaseSync('data/ic.db', { readOnly: true });
const rows = db.prepare("SELECT id,name,category,prompt,prompt_used FROM assets WHERE project_id=? AND category IN ('age','costume') ORDER BY category,name").all(PROJECT);
db.close();

const lines = [];
if (APPLY) lines.push('BACKUP ' + backup());

let changed = 0, skipped = 0;
for (const r of rows) {
  const anchor = r.category === 'age' ? ANCHOR_AGE : ANCHOR_COSTUME;
  const cur = String(r.prompt || '');
  if (cur.startsWith('[PARENT REFERENCE')) { lines.push('SKIP ' + r.category + '/' + r.name); skipped++; continue; }
  const next = anchor + cur;
  if (APPLY) withWriteContext('fix-variant-parent-anchor', () => Assets.update(r.id, { prompt: next, prompt_used: '' }));
  lines.push((APPLY ? 'APPLIED ' : 'DRY ') + r.category + '/' + r.name);
  changed++;
}

const chk = new DatabaseSync('data/ic.db', { readOnly: true });
const after = chk.prepare("SELECT name,category,prompt,prompt_used FROM assets WHERE project_id=? AND category IN ('age','costume')").all(PROJECT);
chk.close();
const anchored = after.filter((r) => String(r.prompt || '').startsWith('[PARENT REFERENCE')).length;
const dirty = after.filter((r) => r.prompt !== r.prompt_used).length;
console.log(lines.join('\n'));
console.log('---');
console.log((APPLY ? 'APPLY' : 'DRY-RUN') + ' changed=' + changed + ' skipped=' + skipped + ' | total=' + rows.length);
console.log('带父参考锚点=' + anchored + '/' + after.length + ' | 待重生成(dirty)=' + dirty + '/' + after.length);
