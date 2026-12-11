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

const MAX_RATE = 5.5;

export function dialogueUnits(text) {
  const t = String(text || '');
  const cjk = (t.match(/[\u4e00-\u9fff]/g) || []).length;
  const words = (t.match(/[A-Za-z0-9']+/g) || []).length;
  return cjk + words;
}

const TIME_RE = /(\d+(?:\.\d+)?)\s*[-~—–至到]\s*(\d+(?:\.\d+)?)\s*(秒|seconds?|secs?|s)/gi;

export function findIntervals(text) {
  return [...String(text || '').matchAll(TIME_RE)].map((m) => ({
    raw: m[0], start: parseFloat(m[1]), end: parseFloat(m[2]), unit: m[3],
  }));
}

export function round2(n) { return Math.round(n * 100) / 100; }

// 计算目标时长：尊重对白语速下限、按动作区间数给时间、硬上限 6s。
// 接受 row 字段 duration / sub_shots，也接受 camelCase（测试友好）。
export function targetDuration(row) {
  const dialogue = row.dialogue;
  const narration = row.narration;
  const subShots = row.sub_shots ?? row.subShots;
  const units = dialogueUnits(dialogue) + dialogueUnits(narration);
  const minByDialogue = Math.ceil(units / MAX_RATE);
  const intervals = findIntervals(subShots).length || 1;
  const old = Number(row.duration ?? row.oldDuration) || 5;
  // 每个动作区间 0.5–2s，三个区间最常见 → 4.5s；对白长则抬高；最高 6s。
  const byAction = Math.min(6, round2(intervals * 1.5));
  const target = Math.min(old, Math.max(minByDialogue, byAction, 2));
  return round2(Math.max(1, Math.min(10, target)));
}

// 把文本中所有时间区间按 old->new 等比压缩，保持单位与格式。
export function scaleIntervals(text, oldDuration, newDuration) {
  const old = Number(oldDuration) || 0;
  const next = Number(newDuration) || 0;
  if (!old || !next || old === next) return String(text || '');
  const k = next / old;
  const s = String(text || '');
  return s.replace(TIME_RE, (m, a, b, unit) => {
    const na = round2(parseFloat(a) * k);
    const nb = round2(parseFloat(b) * k);
    return `${na}-${nb}${unit}`;
  });
}

function backup() {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const dir = path.join('data', 'backups', 'video-duration-fix-' + stamp);
  fs.mkdirSync(dir, { recursive: true });
  const bdb = new DatabaseSync('data/ic.db');
  bdb.exec(`VACUUM INTO '${path.join(dir, 'ic.db').replace(/'/g, "''")}'`);
  bdb.close();
  return dir;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
if (!isMain) {
  // 作为测试模块导入时不执行数据库副作用。
} else {
const db = new DatabaseSync('data/ic.db', { readOnly: true });
const ph = CHAPTERS.map(() => '?').join(',');
const rows = db.prepare(`SELECT id,chapter,idx,duration,dialogue,narration,sub_shots,video_prompt,video_prompt_used FROM shots WHERE project_id=? AND chapter IN (${ph}) ORDER BY chapter,idx`).all(PROJECT, ...CHAPTERS);
db.close();

const lines = [];
if (APPLY) lines.push('BACKUP ' + backup());

const oldDist = {}, newDist = {};
let changed = 0, skipped = 0, oldTotal = 0, newTotal = 0;
const beforeRefs = new Map();

for (const r of rows) {
  const oldDur = Number(r.duration) || 5;
  const newDur = targetDuration(r);
  oldTotal += oldDur;
  newTotal += newDur;
  oldDist[oldDur] = (oldDist[oldDur] || 0) + 1;
  newDist[newDur] = (newDist[newDur] || 0) + 1;

  const vp = String(r.video_prompt || '');
  const refs = [...vp.matchAll(/__MINIMAX_H3_REF_\d+__/g)].map((m) => m[0]);
  beforeRefs.set(r.id, refs.length);

  // 幂等：duration 已等于目标且 sub_shots 时间轴已同步，则跳过。
  // 注意：video_prompt 是自然语言动作描述（H3 按 seconds 参数生成），不含时间区间，故不改。
  const ssNext = scaleIntervals(r.sub_shots, oldDur, newDur);
  if (oldDur === newDur && ssNext === String(r.sub_shots || '') && !r.video_prompt_used) {
    lines.push('SKIP ' + r.chapter.slice(0, 3) + '#' + r.idx); skipped++; continue;
  }

  // 用哨兵值而非空串标记 dirty：db.js initSchema 会把空 video_prompt_used 回填成 video_prompt
  // （老库升级兼容），空串会被抹掉导致渲染引擎识别不到变更。
  if (APPLY) withWriteContext('fix-video-duration', () => Shots.update(r.id, {
    duration: newDur,
    sub_shots: ssNext,
    video_prompt_used: '__OUTDATED__',
  }));
  lines.push((APPLY ? 'APPLIED ' : 'DRY ') + r.chapter.slice(0, 3) + '#' + r.idx + ' ' + oldDur + 's->' + newDur + 's');
  changed++;
}

// 校验
const chk = new DatabaseSync('data/ic.db', { readOnly: true });
const after = chk.prepare(`SELECT id,chapter,idx,duration,dialogue,narration,sub_shots,video_prompt,video_prompt_used FROM shots WHERE project_id=? AND chapter IN (${ph})`).all(PROJECT, ...CHAPTERS);
chk.close();

const over6 = after.filter((r) => Number(r.duration) > 6).map((r) => r.chapter.slice(0, 3) + '#' + r.idx);
const badRate = after.filter((r) => (dialogueUnits(r.dialogue) + dialogueUnits(r.narration)) / Number(r.duration) > MAX_RATE).map((r) => r.chapter.slice(0, 3) + '#' + r.idx);
const badAxis = after.filter((r) => {
  const iv = findIntervals(r.sub_shots);
  if (!iv.length) return false;
  return iv.some((x) => x.start < 0 || x.end > Number(r.duration) + 0.01 || x.start >= x.end);
}).map((r) => r.chapter.slice(0, 3) + '#' + r.idx);
const axisMismatch = after.filter((r) => {
  const ssIv = findIntervals(r.sub_shots);
  if (!ssIv.length) return false;
  const end = Math.max(...ssIv.map((x) => x.end));
  return Math.abs(end - Number(r.duration)) > 0.05;
}).map((r) => r.chapter.slice(0, 3) + '#' + r.idx);
const refChanged = after.filter((r) => [...String(r.video_prompt || '').matchAll(/__MINIMAX_H3_REF_\d+__/g)].length !== beforeRefs.get(r.id)).map((r) => r.chapter.slice(0, 3) + '#' + r.idx);
const styleMissing = after.filter((r) => !String(r.video_prompt || '').startsWith('Art style: Chinese ancient rural historical comedy') || !String(r.video_prompt || '').includes('[SONG VISUAL v1]') || !String(r.video_prompt || '').includes('[STYLE ANCHOR v1]')).map((r) => r.chapter.slice(0, 3) + '#' + r.idx);
const dirty = after.filter((r) => r.video_prompt !== r.video_prompt_used).length;

console.log(lines.join('\n'));
console.log('---');
console.log((APPLY ? 'APPLY' : 'DRY-RUN') + ' changed=' + changed + ' skipped=' + skipped + ' total=' + rows.length);
console.log('总时长 ' + oldTotal + 's -> ' + newTotal + 's (压缩 ' + (100 * (1 - newTotal / oldTotal)).toFixed(1) + '%)');
console.log('旧分布=' + JSON.stringify(oldDist));
console.log('新分布=' + JSON.stringify(newDist));
console.log('--- 校验 ---');
console.log('超6s=' + over6.length + (over6.length ? ' [' + over6.join(',') + ']' : ''));
console.log('语速超标=' + badRate.length + (badRate.length ? ' [' + badRate.join(',') + ']' : ''));
console.log('时间轴越界=' + badAxis.length + (badAxis.length ? ' [' + badAxis.join(',') + ']' : ''));
console.log('VP/SS时间轴不一致=' + axisMismatch.length + (axisMismatch.length ? ' [' + axisMismatch.join(',') + ']' : ''));
console.log('参考标记变化=' + refChanged.length + (refChanged.length ? ' [' + refChanged.join(',') + ']' : ''));
console.log('风格块缺失=' + styleMissing.length + (styleMissing.length ? ' [' + styleMissing.join(',') + ']' : ''));
console.log('待重渲染(dirty)=' + dirty + '/' + after.length);
}
