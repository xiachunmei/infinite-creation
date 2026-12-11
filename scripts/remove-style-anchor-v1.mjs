import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Shots, withWriteContext } from '../lib/core/index.js';

const APPLY = process.argv.includes('--apply');
const BLOCK = '[STYLE ANCHOR v1]';
const OUTDATED = '__OUTDATED__';

function backup() {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const dir = path.join('data', 'backups', 'remove-style-anchor-' + stamp);
  fs.mkdirSync(dir, { recursive: true });
  const bdb = new DatabaseSync('data/ic.db');
  bdb.exec(`VACUUM INTO '${path.join(dir, 'ic.db').replace(/'/g, "''")}'`);
  bdb.close();
  return dir;
}

// 删除末尾的 STYLE ANCHOR 块及其前面的空行；块后若还有内容则报错（不猜测）。
export function removeStyleAnchor(prompt) {
  const p = String(prompt || '');
  const i = p.indexOf(BLOCK);
  if (i < 0) return { changed: false, text: p };
  const after = p.slice(i + BLOCK.length);
  if (after.replace(/\s/g, '').length > 0 && !after.trimStart().startsWith('STYLE ANCHOR:')) {
    throw new Error('STYLE ANCHOR 块后存在意外内容，拒绝自动删除');
  }
  const text = p.slice(0, i).replace(/\n+\s*$/, '');
  return { changed: true, text };
}

const db = new DatabaseSync('data/ic.db', { readOnly: true });
const rows = db.prepare("SELECT id,project_id,chapter,idx,video_prompt,video_prompt_used FROM shots WHERE video_prompt LIKE ?").all('%' + BLOCK + '%');
db.close();

const lines = [];
if (APPLY) lines.push('BACKUP ' + backup());

let changed = 0;
const beforeRefs = new Map();
for (const r of rows) {
  const p = String(r.video_prompt || '');
  const refs = [...p.matchAll(/__MINIMAX_H3_REF_\d+__/g)].map((m) => m[0]).join(',');
  beforeRefs.set(r.id, refs);
  const { text } = removeStyleAnchor(p);
  if (text === p) { lines.push('SKIP ' + r.chapter + '#' + r.idx); continue; }
  // 用哨兵值标记 dirty，避免 db.js initSchema 把空 video_prompt_used 回填抹掉
  if (APPLY) withWriteContext('remove-style-anchor-v1', () => Shots.update(r.id, { video_prompt: text, video_prompt_used: OUTDATED }));
  lines.push((APPLY ? 'APPLIED ' : 'DRY ') + String(r.chapter).slice(0, 8) + '#' + r.idx);
  changed++;
}

const chk = new DatabaseSync('data/ic.db', { readOnly: true });
const after = chk.prepare("SELECT id,video_prompt,video_prompt_used FROM shots WHERE video_prompt LIKE ?").all('%' + BLOCK + '%');
chk.close();
const chkAll = new DatabaseSync('data/ic.db', { readOnly: true });
const totalWithBlock = chkAll.prepare("SELECT COUNT(*) n FROM shots WHERE video_prompt LIKE ?").get('%' + BLOCK + '%').n;
chkAll.close();
const refChanged = after.filter((r) => [...String(r.video_prompt || '').matchAll(/__MINIMAX_H3_REF_\d+__/g)].map((m) => m[0]).join(',') !== beforeRefs.get(r.id)).length;

console.log(lines.join('\n'));
console.log('---');
console.log((APPLY ? 'APPLY' : 'DRY-RUN') + ' changed=' + changed + ' scanned=' + rows.length);
console.log('残留含块镜头=' + totalWithBlock);
console.log('参考标记变化=' + refChanged);
