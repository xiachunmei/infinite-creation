import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Shots, withWriteContext } from '../lib/core/index.js';

const PROJECT = '1b951fb2-062e-4d82-856e-bc20ecacd670';
const APPLY = process.argv.includes('--apply');
const CHAPTERS = [
  '第一章：墙头掉下个林妹妹',
  '第二章：送鱼糊了对联',
  '第三章：一脚踩塌门槛',
  '第四章：手帕洗碎了',
];

const HEAD = 'Art style: Chinese ancient rural historical comedy, warm earthy palette, premium 3D AI-manhua painterly background with soft dimensional shading, semi-realistic 3D CGI anime cel-shading, soft diffused dawn light, volumetric light, crisp texture detail on rammed earth and rough cotton, subtle depth of field.\n\n';

const TAIL = `
[SONG VISUAL v1]
SONG DYNASTY VISUAL CONTRACT: Song-dynasty (960–1279) rural and market-town life.
Muted low-saturation Song palette — celadon grey, rice white, ochre, ink green, pale lotus pink.
Song-style wardrobe: women in straight-collar duijin beizi jacket with pleated baidie skirt, men in round-collar robes or zhidui, plain practical cloth for commoners.
Song wooden vernacular architecture, bamboo fences, lattice windows, tiled eaves; props include tea-whisking bowls, rough porcelain, bamboo baskets, grain-drying racks, oil lamps.
No other dynasty, no modern elements.

[STYLE ANCHOR v1]
STYLE ANCHOR: Photorealistic 3D cinematic render — high-end semi-realistic 3D CGI with refined East Asian faces, physically based PBR materials, subsurface scattering on skin, real woven fabric with natural folds, rich tactile textures, warm golden-hour diffused lighting, volumetric haze, cinematic depth of field, crisp sculpted forms, volumetric and physically grounded, NOT flat, NOT cel-shaded.`;

function backup() {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const dir = path.join('data', 'backups', 'video-prompt-style-' + stamp);
  fs.mkdirSync(dir, { recursive: true });
  const bdb = new DatabaseSync('data/ic.db');
  bdb.exec(`VACUUM INTO '${path.join(dir, 'ic.db').replace(/'/g, "''")}'`);
  bdb.close();
  return dir;
}

const db = new DatabaseSync('data/ic.db', { readOnly: true });
const ph = CHAPTERS.map(() => '?').join(',');
const rows = db.prepare(`SELECT id,chapter,idx,video_prompt FROM shots WHERE project_id=? AND chapter IN (${ph}) ORDER BY chapter,idx`).all(PROJECT, ...CHAPTERS);
db.close();

const lines = [];
if (APPLY) lines.push('BACKUP ' + backup());

let changed = 0, skipped = 0;
for (const r of rows) {
  const cur = String(r.video_prompt || '');
  if (cur.startsWith(HEAD.trimStart()) && cur.includes('[SONG VISUAL v1]') && cur.includes('[STYLE ANCHOR v1]')) {
    lines.push('SKIP ' + r.chapter + '#' + r.idx); skipped++; continue;
  }
  const next = HEAD + cur.trim() + '\n' + TAIL;
  if (APPLY) withWriteContext('add-video-style-anchor', () => Shots.update(r.id, { video_prompt: next, video_prompt_used: '' }));
  lines.push((APPLY ? 'APPLIED ' : 'DRY ') + r.chapter + '#' + r.idx);
  changed++;
}

const chk = new DatabaseSync('data/ic.db', { readOnly: true });
const after = chk.prepare(`SELECT chapter,video_prompt,video_prompt_used FROM shots WHERE project_id=? AND chapter IN (${ph})`).all(PROJECT, ...CHAPTERS);
chk.close();
const head = after.filter(r => String(r.video_prompt||'').startsWith('Art style: Chinese ancient rural historical comedy')).length;
const song = after.filter(r => String(r.video_prompt||'').includes('[SONG VISUAL v1]')).length;
const anchor = after.filter(r => String(r.video_prompt||'').includes('[STYLE ANCHOR v1]')).length;
const dirty = after.filter(r => r.video_prompt !== r.video_prompt_used).length;
console.log(lines.join('\n'));
console.log('---');
console.log((APPLY ? 'APPLY' : 'DRY-RUN') + ' changed=' + changed + ' skipped=' + skipped + ' | total=' + rows.length);
console.log('Art开头=' + head + ' SONG=' + song + ' ANCHOR=' + anchor + ' | 待重渲染(dirty)=' + dirty + '/' + after.length);
