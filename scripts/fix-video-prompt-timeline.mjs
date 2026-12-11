import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { Shots, withWriteContext } from '../lib/core/index.js';
import { findIntervals, scaleIntervals, round2 } from './fix-video-duration.mjs';

const APPLY = process.argv.includes('--apply');
const OUTDATED = '__OUTDATED__';

function backup() {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const dir = path.join('data', 'backups', 'video-prompt-timeline-' + stamp);
  fs.mkdirSync(dir, { recursive: true });
  const bdb = new DatabaseSync('data/ic.db');
  bdb.exec(`VACUUM INTO '${path.join(dir, 'ic.db').replace(/'/g, "''")}'`);
  bdb.close();
  return dir;
}

export function transformTimeline(prompt, duration) {
  const p = String(prompt || '');
  const iv = findIntervals(p);
  if (!iv.length) return { out: p, edits: [] };
  const oldMax = Math.max(...iv.map((x) => x.end));
  const dur = Number(duration) || 0;
  if (!oldMax || !dur || oldMax <= dur + 0.05) return { out: p, edits: [] };
  const out = scaleIntervals(p, oldMax, dur);
  return { out, edits: [{ oldMax, newMax: dur, intervals: iv.length }] };
}

// ---------- main ----------
const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isMain) {
  const db = new DatabaseSync('data/ic.db', { readOnly: true });
  const rows = db.prepare("SELECT id,project_id,chapter,idx,duration,video_prompt,video_prompt_used FROM shots WHERE video_prompt <> '' AND duration > 0").all();
  db.close();

  let changed = 0, skipped = 0;
  const byProj = {};
  const logs = [];
  for (const r of rows) {
    const { out, edits } = transformTimeline(r.video_prompt, r.duration);
    const k = r.project_id.slice(0, 8);
    if (!edits.length) { skipped++; continue; }
    byProj[k] ||= { prompts: 0, intervals: 0 };
    byProj[k].prompts++;
    byProj[k].intervals += edits[0].intervals;
    if (logs.length < 25) {
      logs.push(`[${k} ${r.chapter} idx=${r.idx}] ${edits[0].oldMax}s -> ${edits[0].newMax}s (${edits[0].intervals} intervals)`);
    }
    changed++;
    if (APPLY) withWriteContext('fix-video-prompt-timeline', () => Shots.update(r.id, { video_prompt: out, video_prompt_used: OUTDATED }));
  }
  if (APPLY) logs.unshift('BACKUP ' + backup());
  console.log(logs.join('\n'));
  console.log('\n---');
  console.log((APPLY ? 'APPLY' : 'DRY-RUN') + ` prompts=${rows.length} changed=${changed} skipped=${skipped}`);
  console.log('byProject:', JSON.stringify(byProj));
  if (APPLY) {
    const chk = new DatabaseSync('data/ic.db', { readOnly: true });
    const dirty = chk.prepare("SELECT COUNT(*) c FROM shots WHERE video_prompt_used=?").get(OUTDATED).c;
    chk.close();
    console.log(`dirty(${OUTDATED})=${dirty}`);
  }
}
