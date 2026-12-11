import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Assets, withWriteContext } from '../lib/core/index.js';

const PROJECT = '1b951fb2-062e-4d82-856e-bc20ecacd670';
const APPLY = process.argv.includes('--apply');

const NEW_PROMPTS = [
  {
    id: '813587b4-2b4a-474a-9257-73d183f166e2', name: '林诗音',
    prompt: 'Keep the exact same character identity, East Asian face, facial structure, features, body build, hairstyle, Northern Song wardrobe and art style as the reference images — this is the same person, only younger. Change ONLY the age/life stage to her younger years: a teenage girl in the same Northern Song scholar household, fresh and unlined skin, the same plain life-worn East Asian face, the same delicate features, the same pale blue-grey fine-cotton cross-collar dress with the plain sleeveless over-vest, the same low bun with a plain wooden hairpin. HARD: keep the East Asian facial structure and Northern Song costume exactly as the reference image; do NOT change ethnicity, do NOT Westernize the face, do NOT switch to modern clothing. No leather jacket, no denim, no modern outfit, no European-American face, no Western hairstyle. Keep the same 16:9 character-sheet composition (chest-up portrait + full-body front/side/back views) on a warm cream background and the same semi-realistic 3D motion-comic rendering style. No text, no watermark, no logo.',
  },
  {
    id: '29c82e56-0d80-43cc-9fb1-ea49c727fdfb', name: '李大丫',
    prompt: 'Keep the exact same character identity, East Asian face, facial structure, features, sturdy build, hairstyle, Northern Song wardrobe and art style as the reference images — this is the same person, only younger. Change ONLY the age/life stage to her younger years: a younger Northern Song farm girl with the same broad round healthy sun-kissed East Asian face, the same thick dark brows and large deep-brown eyes, the same two coarse braids with flyaway strands, the same faded indigo coarse-cloth cross-collar short jacket with sleeves rolled to the elbows and dark grey coarse trousers. HARD: keep the East Asian facial structure and Northern Song costume exactly as the reference image; do NOT change ethnicity, do NOT Westernize the face, do NOT switch to modern clothing. No leather jacket, no denim, no modern outfit, no European-American face, no Western hairstyle. Keep the same 16:9 character-sheet composition (chest-up portrait + full-body front/side/back views) on a warm cream background and the same semi-realistic 3D motion-comic rendering style. No text, no watermark, no logo.',
  },
  {
    id: '6fefd44b-0092-4d58-ad08-c46736a194f9', name: '林秀才',
    prompt: 'Keep the exact same character identity, East Asian face, facial structure, features, lean build, hairstyle, Northern Song wardrobe and art style as the reference images — this is the same person, only younger. Change ONLY the age/life stage to his younger years: a younger Northern Song village scholar in his thirties with the same long narrow East Asian face, the same gentle tired eyes, fewer wrinkles but the same life-worn bookish air, the same faded blue-grey coarse-cloth long robe and old square scholar cap. HARD: keep the East Asian facial structure and Northern Song costume exactly as the reference image; do NOT change ethnicity, do NOT Westernize the face, do NOT switch to modern clothing. No leather jacket, no denim, no modern outfit, no European-American face, no Western hairstyle. Keep the same 16:9 character-sheet composition (chest-up portrait + full-body front/side/back views) on a warm cream background and the same semi-realistic 3D motion-comic rendering style. No text, no watermark, no logo.',
  },
];

function backup() {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const dir = path.join('data', 'backups', 'age-variant-fix-' + stamp);
  fs.mkdirSync(dir, { recursive: true });
  const bdb = new DatabaseSync('data/ic.db');
  bdb.exec(`VACUUM INTO '${path.join(dir, 'ic.db').replace(/'/g, "''")}'`);
  bdb.close();
  return dir;
}

// 找到这 3 个角色的 age 变体资产 id
const db = new DatabaseSync('data/ic.db', { readOnly: true });
const variants = db.prepare("SELECT id,name,parent_id,prompt,prompt_used FROM assets WHERE project_id=? AND category='age'").all(PROJECT);
db.close();
const byParent = new Map(variants.map((v) => [v.parent_id, v]));

const lines = [];
if (APPLY) lines.push('BACKUP ' + backup());

let changed = 0, missing = 0;
for (const item of NEW_PROMPTS) {
  const v = byParent.get(item.id);
  if (!v) { lines.push('MISSING age变体 for ' + item.name); missing++; continue; }
  // prompt_locked 保持 0（变体通常未被用户锁定）；清空 prompt_used 让系统识别为已改需重生成
  if (APPLY) withWriteContext('fix-song-age-variant', () => Assets.update(v.id, { prompt: item.prompt, prompt_used: '' }));
  lines.push((APPLY ? 'APPLIED ' : 'DRY ') + item.name + '-年轻 (asset ' + v.id + ')');
  changed++;
}

const chk = new DatabaseSync('data/ic.db', { readOnly: true });
const after = chk.prepare("SELECT v.name,p.name AS parent,v.prompt,v.prompt_used FROM assets v JOIN assets p ON v.parent_id=p.id WHERE v.project_id=? AND v.category='age'").all(PROJECT);
chk.close();
const western = after.filter((r) => /Western|European-American|leather jacket|denim/i.test(r.prompt || '')).map((r) => r.name);
const eastern = after.filter((r) => /East Asian|Northern Song/i.test(r.prompt || '')).length;
const dirty = after.filter((r) => r.prompt !== r.prompt_used).length;
console.log(lines.join('\n'));
console.log('---');
console.log((APPLY ? 'APPLY' : 'DRY-RUN') + ' changed=' + changed + ' missing=' + missing);
console.log('残留 Western 模板=' + western.length + (western.length ? ' [' + western.join(',') + ']' : ''));
console.log('含东亚/宋代约束=' + eastern + '/' + after.length);
console.log('待重生成(dirty)=' + dirty + '/' + after.length);
