import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Shots, withWriteContext } from '../lib/core/index.js';

const APPLY = process.argv.includes('--apply');
const MAX_RATE = 5.5;
const OUTDATED = '__OUTDATED__';
const ONLY = process.argv.find((a) => a.startsWith('--project='))?.split('=')[1];

function backup() {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const dir = path.join('data', 'backups', 'video-duration-global-' + stamp);
  fs.mkdirSync(dir, { recursive: true });
  const bdb = new DatabaseSync('data/ic.db');
  bdb.exec(`VACUUM INTO '${path.join(dir, 'ic.db').replace(/'/g, "''")}'`);
  bdb.close();
  return dir;
}

export function dialogueUnits(text) {
  const t = String(text || '');
  return (t.match(/[\u4e00-\u9fff]/g) || []).length + (t.match(/[A-Za-z0-9']+/g) || []).length;
}
const TIME_RE = /(\d+(?:\.\d+)?)\s*[-~—–至到]\s*(\d+(?:\.\d+)?)\s*(秒|seconds?|secs?|s)/gi;
export function findIntervals(text) { return [...String(text || '').matchAll(TIME_RE)].map((m) => ({ start: parseFloat(m[1]), end: parseFloat(m[2]), raw: m[0] })); }
function round2(n) { return Math.round(n * 100) / 100; }

export function targetDuration(row) {
  const units = dialogueUnits(row.dialogue) + dialogueUnits(row.narration);
  const minByDialogue = Math.ceil(units / MAX_RATE);
  const intervals = findIntervals(row.sub_shots).length || 1;
  const old = Number(row.duration) || 5;
  // 上限 6s；按动作区间数分配；尊重语速下限；不超过旧时长
  const byAction = Math.min(6, round2(intervals * 1.5));
  return round2(Math.max(1, Math.min(10, Math.min(old, Math.max(minByDialogue, byAction, 2)))));
}

export function scaleIntervals(text, oldDur, newDur) {
  const old = Number(oldDur) || 0, next = Number(newDur) || 0;
  if (!old || !next || old === next) return String(text || '');
  const k = next / old;
  return String(text || '').replace(TIME_RE, (m, a, b, unit) => `${round2(parseFloat(a) * k)}-${round2(parseFloat(b) * k)}${unit}`);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
if (isMain) {
const db = new DatabaseSync('data/ic.db', { readOnly: true });
const where = ONLY ? 'WHERE project_id=?' : '';
const rows = db.prepare(`SELECT id,project_id,chapter,idx,duration,dialogue,narration,sub_shots,video_prompt,video_prompt_used FROM shots ${where} ORDER BY project_id,chapter,idx`).all(...(ONLY ? [ONLY] : []));
db.close();

const lines = [];
if (APPLY) lines.push('BACKUP ' + backup());

let changed = 0, skipped = 0;
const oldDist = {}, newDist = {};
let oldTotal = 0, newTotal = 0;
const byProject = {};

for (const r of rows) {
  const oldDur = Number(r.duration) || 5;
  const newDur = targetDuration(r);
  oldTotal += oldDur; newTotal += newDur;
  oldDist[oldDur] = (oldDist[oldDur] || 0) + 1;
  newDist[newDur] = (newDist[newDur] || 0) + 1;
  const p = r.project_id.slice(0, 8);
  byProject[p] = byProject[p] || { n: 0, changed: 0, old: 0, neu: 0 };
  byProject[p].n++; byProject[p].old += oldDur; byProject[p].neu += newDur;

  const ssNext = scaleIntervals(r.sub_shots, oldDur, newDur);
  const isDirty = String(r.video_prompt_used || '') === OUTDATED || r.video_prompt !== r.video_prompt_used;
  if (oldDur === newDur && ssNext === String(r.sub_shots || '') && isDirty) { skipped++; continue; }

  if (APPLY) withWriteContext('fix-video-duration-global', () => Shots.update(r.id, {
    duration: newDur,
    sub_shots: ssNext,
    video_prompt_used: OUTDATED,
  }));
  byProject[p].changed++;
  changed++;
}
if (APPLY) {
  for (const [p, v] of Object.entries(byProject)) lines.push('PROJECT ' + p + ' shots=' + v.n + ' changed=' + v.changed + ' ' + v.old + 's->' + v.neu + 's');
}

const chk = new DatabaseSync('data/ic.db', { readOnly: true });
const after = chk.prepare(`SELECT id,project_id,chapter,idx,duration,dialogue,narration,sub_shots,video_prompt,video_prompt_used FROM shots ${where}`).all(...(ONLY ? [ONLY] : []));
chk.close();
const over6 = after.filter((r) => Number(r.duration) > 6).length;
const over10 = after.filter((r) => Number(r.duration) > 10).length;
const badRate = after.filter((r) => (dialogueUnits(r.dialogue) + dialogueUnits(r.narration)) / Number(r.duration) > MAX_RATE).length;
const badAxis = after.filter((r) => { const iv = findIntervals(r.sub_shots); return iv.length && (Math.max(...iv.map((x) => x.end)) > Number(r.duration) + 0.05 || iv.some((x) => x.start >= x.end)); }).length;
const dirty = after.filter((r) => String(r.video_prompt_used || '') === OUTDATED).length;

console.log(lines.join('\n'));
console.log('---');
console.log((APPLY ? 'APPLY' : 'DRY-RUN') + ' changed=' + changed + ' skipped=' + skipped + ' total=' + rows.length);
console.log('总时长 ' + oldTotal + 's -> ' + newTotal + 's (压缩 ' + (oldTotal ? (100 * (1 - newTotal / oldTotal)).toFixed(1) : '0') + '%)');
console.log('新分布=' + JSON.stringify(newDist));
console.log('--- 校验 ---');
console.log('超6s=' + over6 + ' | 超10s=' + over10 + ' | 语速超标=' + badRate + ' | 时间轴越界=' + badAxis);
console.log('dirty(哨兵)=' + dirty + '/' + after.length);
}
