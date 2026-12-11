import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { Shots, withWriteContext } from '../lib/core/index.js';

const APPLY = process.argv.includes('--apply');
const OUTDATED = '__OUTDATED__';

function backup() {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const dir = path.join('data', 'backups', 'entity-ref-binding-' + stamp);
  fs.mkdirSync(dir, { recursive: true });
  const bdb = new DatabaseSync('data/ic.db');
  bdb.exec(`VACUUM INTO '${path.join(dir, 'ic.db').replace(/'/g, "''")}'`);
  bdb.close();
  return dir;
}

const isVoice = (desc) => /voice|声音|timbre|narration|旁白/i.test(desc);
const PERSON_ROLE = /\b(firefighter|fireman|doctor|nurse|teacher|farmer|officer|detective|police|guard|waiter|waitress|clerk|manager|boy|girl|man|woman|child|baby|grandmother|grandfather|mother|father|sister|brother|narrator|courier|driver|soldier|captain|sergeant|corporal|lieutenant|priest|monk|merchant|shopkeeper|vendor|neighbor|stranger|intruder|reporter|journalist|student|pupil|kid|teenager|elder|lady|gentleman|mrs|mr|ms|dr|professor|sheriff|mayor|judge|lawyer|baker|blacksmith|barber|craftsman|servant|maid|butler|cook|chief|boss|customer|client|guest|visitor|passenger|patient|secretary|assistant|apprentice)\b/i;

// Protect honorific abbreviations so "Mrs. Edith Abbett" is not split at the period.
function declText(p, from) {
  const rest = p.slice(from).replace(/\b(Mrs|Mr|Ms|Dr|Prof|St|Jr|Sr)\./gi, (m) => m.replace('.', '\u0001'));
  const end = rest.search(/[,，\n。]|\.\s/);
  let seg = end === -1 ? rest : rest.slice(0, end);
  seg = seg.split('\u0001').join('.').trim();
  return { seg, consumed: (end === -1 ? rest.length : end) };
}

// Parse the header REF declarations. Returns body start offset and image entities.
export function parseHeader(prompt) {
  const p = String(prompt || '');
  const entities = [];
  let headerEnd = 0;
  const re = /__MINIMAX_H3_REF_(\d+)__\s*`?\s*is\s+/g;
  let m;
  while ((m = re.exec(p))) {
    const n = Number(m[1]);
    const { seg, consumed } = declText(p, m.index + m[0].length);
    headerEnd = Math.max(headerEnd, m.index + m[0].length + consumed);
    if (!seg || isVoice(seg)) continue;
    const desc = seg.replace(/^the\s+/i, '').trim();
    const isSceneProp = !PERSON_ROLE.test(desc) && /^the\s+/i.test(seg);
    entities.push({ n, desc, raw: seg, isSceneProp });
  }
  return { headerEnd, entities };
}

// Candidate surface forms for an entity name (full + short Chinese given name).
export function nameCandidates(desc) {
  const out = new Set();
  const d = desc.trim();
  if (!d) return [];
  out.add(d);
  // Chinese given-name alias: 林诗音 -> 诗音, 李大丫 -> 大丫, 林秀才 -> 秀才
  if (/^[\u4e00-\u9fa5]{3}$/.test(d)) out.add(d.slice(1));
  return [...out].filter(Boolean).sort((a, b) => b.length - a.length);
}

function boundaryOk(text, idx, len, name) {
  const before = idx === 0 ? '' : text[idx - 1];
  const after = text[idx + len] || '';
  if (/^[A-Za-z0-9]$/.test(name[0] || '')) {
    if (/[A-Za-z0-9]/.test(before) || /[A-Za-z0-9]/.test(after)) return false;
  }
  return true;
}

function findFirstMention(body, names) {
  let best = null;
  for (const name of names) {
    const lower = body.toLowerCase();
    const lname = name.toLowerCase();
    let from = 0, idx;
    while ((idx = lower.indexOf(lname, from)) !== -1) {
      if (boundaryOk(body, idx, name.length, name)) {
        if (!best || idx < best.idx || (idx === best.idx && name.length > best.name.length)) {
          best = { idx, name: body.slice(idx, idx + name.length) };
        }
        break;
      }
      from = idx + 1;
    }
  }
  return best;
}

export function transformPrompt(prompt) {
  const p = String(prompt || '');
  const { headerEnd, entities } = parseHeader(p);
  const body = p.slice(headerEnd);
  const edits = [];
  for (const ent of entities) {
    const refToken = `__MINIMAX_H3_REF_${ent.n}__`;
    // Already bound anywhere in the body → skip (idempotent + don't duplicate).
    if (body.includes(refToken)) continue;
    const names = nameCandidates(ent.desc);
    const mention = findFirstMention(body, names);
    if (!mention) continue;
    const suffix = ent.isSceneProp ? ` from ${refToken}` : ` (matching ${refToken})`;
    const at = headerEnd + mention.idx + mention.name.length;
    edits.push({ at, name: mention.name, ref: ent.n, kind: ent.isSceneProp ? 'scene/prop' : 'char', suffix });
  }
  let out = p;
  for (const e of [...edits].sort((a, b) => b.at - a.at)) {
    out = out.slice(0, e.at) + e.suffix + out.slice(e.at);
  }
  return { out, edits, entities };
}

// ---------- main ----------
const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isMain) {
  const db = new DatabaseSync('data/ic.db', { readOnly: true });
  const rows = db.prepare("SELECT id,project_id,chapter,idx,video_prompt FROM shots WHERE video_prompt LIKE '%__MINIMAX_H3_REF_%' ORDER BY project_id, chapter, idx").all();
  db.close();

  let changed = 0, skipped = 0, totalEdits = 0;
  const byProj = {};
  const logs = [];
  for (const r of rows) {
    const { out, edits } = transformPrompt(String(r.video_prompt || ''));
    totalEdits += edits.length;
    const k = r.project_id.slice(0, 8);
    byProj[k] ||= { prompts: 0, edits: 0 };
    byProj[k].prompts++;
    byProj[k].edits += edits.length;
    if (!edits.length) { skipped++; continue; }
    if (logs.length < 40) {
      logs.push(`\n[${k} ${r.chapter} idx=${r.idx}] edits=${edits.length}`);
      for (const e of edits.slice(0, 6)) logs.push(`   + ${e.kind} "${e.name}" -> R${e.ref}: ${e.suffix.trim()}`);
    }
    changed++;
    if (APPLY) withWriteContext('fix-entity-ref-binding', () => Shots.update(r.id, { video_prompt: out, video_prompt_used: OUTDATED }));
  }
  if (APPLY) logs.unshift('BACKUP ' + backup());
  console.log(logs.join('\n'));
  console.log('\n---');
  console.log((APPLY ? 'APPLY' : 'DRY-RUN') + ` prompts=${rows.length} changed=${changed} skipped=${skipped} totalEdits=${totalEdits}`);
  console.log('byProject:', JSON.stringify(byProj));
  if (APPLY) {
    const chk = new DatabaseSync('data/ic.db', { readOnly: true });
    const dirty = chk.prepare("SELECT COUNT(*) c FROM shots WHERE video_prompt_used=?").get(OUTDATED).c;
    chk.close();
    console.log(`dirty(${OUTDATED})=${dirty}`);
  }
}
