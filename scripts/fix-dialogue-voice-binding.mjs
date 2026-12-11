import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { Shots, withWriteContext } from '../lib/core/index.js';

const APPLY = process.argv.includes('--apply');
const OUTDATED = '__OUTDATED__';

function backup() {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const dir = path.join('data', 'backups', 'dialogue-voice-binding-' + stamp);
  fs.mkdirSync(dir, { recursive: true });
  const bdb = new DatabaseSync('data/ic.db');
  bdb.exec(`VACUUM INTO '${path.join(dir, 'ic.db').replace(/'/g, "''")}'`);
  bdb.close();
  return dir;
}

const norm = (s) => String(s || '').toLowerCase().replace(/['’`]/g, "'").replace(/[，。,.!！?？：:；;、"“”\s]/g, '').trim();
const deBacktick = (p) => String(p || '').replace(/`/g, '');

// Extract speaker voice refs from the declaration header.
// Handles: "the voice of X", "X's voice", "X's own voice", "X的声音", "the narration voice of X".
export function extractVoiceRefs(prompt) {
  const clean = deBacktick(prompt);
  const map = new Map();
  const chunks = clean.split(/(?=__MINIMAX_H3_REF_\d+__\s+is\s+)/);
  for (const chunk of chunks) {
    const m = chunk.match(/^__MINIMAX_H3_REF_(\d+)__\s+is\s+([\s\S]*)/);
    if (!m) continue;
    const n = Number(m[1]);
    const desc = m[2].split(/[,，.。]/)[0].trim();
    if (!/\bvoice\b|声音|timbre/i.test(desc)) continue;
    let name = null;
    let x = desc.match(/\bvoice\s+of\s+(.+)$/i);
    if (x) name = x[1];
    else if ((x = desc.match(/^(.+)['’]s\s+(?:own\s+)?(?:narration\s+)?voice$/i))) name = x[1];
    else if ((x = desc.match(/^(.+)的声音$/))) name = x[1];
    if (name) map.set(norm(name), n);
  }
  return map;
}

// Chinese <-> romanized aliases. Canonical Chinese form listed first.
const ALIASES = {
  '李大丫': ['Li Daya', 'Daya', '大丫'],
  '林诗音': ['Lin Shiyin', 'Shiyin', '诗音'],
  '石头': ['Shi Tou', 'Shitou'],
  '林秀才': ['Lin Xiucai', 'Xiucai'],
  '大夫': ['Doctor', 'the doctor'],
  '车把式甲': ['Che Bashi', 'Cart Driver'],
  '收粮掌柜': ['Grain Collector'],
  '粮行掌柜': ['Grain Shopkeeper'],
  '赵癞子': ['Zhao Laizi'],
  '王员外': ['Wang Yuanwai'],
  '钱老板': ['Qian Boss'],
  '村长': ['Village Head'],
  '李念诗': ['Li Nianshi'],
};
function canonicalCandidates(name) {
  const n = norm(name);
  const out = new Set([n]);
  for (const [cn, ens] of Object.entries(ALIASES)) {
    if (norm(cn) === n || ens.some((e) => norm(e) === n)) {
      out.add(norm(cn));
      ens.forEach((e) => out.add(norm(e)));
    }
  }
  return [...out];
}
function refForSpeaker(voiceRefs, name) {
  for (const cand of canonicalCandidates(name)) if (voiceRefs.has(cand)) return voiceRefs.get(cand);
  return null;
}
function canonicalDisplay(name) {
  for (const [cn, ens] of Object.entries(ALIASES)) {
    if (norm(cn) === norm(name) || ens.some((e) => norm(e) === norm(name))) return cn;
  }
  return name;
}

export function parseDialogueField(dialogue) {
  const out = [];
  for (const raw of String(dialogue || '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const m = line.match(/^([^:：]+)[:：](.*)$/);
    if (!m) continue;
    const speakers = m[1].split(/[、,，/]/).map((s) => s.trim()).filter(Boolean);
    out.push({ speakers, text: m[2].trim() });
  }
  return out;
}

const stripForMatch = (s) => norm(s).replace(/[…·—-]/g, '');

// Prefer the nearest speaker name in the clause right before the line (H3 convention:
// name is stated with the speech verb). Fall back to the dialogue field by text.
export function resolveSpeaker(prompt, dialogueField, lineStart, lineText, preferContext) {
  const before = prompt.slice(Math.max(0, lineStart - 180), lineStart);
  const names = Object.entries(ALIASES).flatMap(([cn, ens]) => [cn, ...ens]);
  let best = null, bestPos = -1;
  for (const name of names) {
    const idx = before.lastIndexOf(name);
    if (idx > bestPos || (idx === bestPos && best && !ensHasShort(name))) { bestPos = idx; best = name; }
  }
  function ensHasShort(n) { return Object.values(ALIASES).some((arr) => arr.includes(n)); }
  if (best && (preferContext || bestPos >= before.length - 120)) {
    return { name: canonicalDisplay(best), source: 'context' };
  }
  const dlg = parseDialogueField(dialogueField);
  const qNorm = stripForMatch(lineText);
  for (const d of dlg) {
    const dn = stripForMatch(d.text);
    if (dn && (dn === qNorm || dn.includes(qNorm) || qNorm.includes(dn))) {
      return { name: canonicalDisplay(d.speakers[0] || ''), source: 'dialogue' };
    }
  }
  if (best) return { name: canonicalDisplay(best), source: 'context' };
  return { name: '', source: 'none' };
}

export function voicePhrase(name, refNum) {
  return refNum ? `in ${name}'s voice from __MINIMAX_H3_REF_${refNum}__` : `in ${name}'s voice`;
}

// A line is already bound only when a DECLARED VOICE ref, an explicit "voice from REF"
// phrase, or an (Sx) speaker id sits in the clause right before the line.
function introAlreadyBound(prompt, lineStart, voiceRefs) {
  // Immediate window: our own injected phrase always sits right next to the marker.
  const immediate = prompt.slice(Math.max(0, lineStart - 90), lineStart);
  if (/\bin\s+[^,.:；;]{1,24}['’]s\s+voice\b/i.test(immediate)) return true;
  const before = prompt.slice(Math.max(0, lineStart - 170), lineStart);
  const starts = [before.lastIndexOf('。'), before.lastIndexOf('. '), before.lastIndexOf('」'), before.lastIndexOf('</d>'), before.lastIndexOf('\n')];
  const intro = before.slice(Math.max(...starts) + 1);
  if (/voice\s+(?:from|of)\s+__MINIMAX_H3_REF_\d+__|\(S\d\)|音色|的声音/i.test(intro)) return true;
  // Narration / described timbre already tells the model the voice; do not mislabel it as a character.
  if (/\bnarration\b|\bvoiceover\b|\bin\s+[^.。:：]{1,60}\bvoice\b/i.test(intro)) return true;
  const voiceNums = new Set(voiceRefs.values());
  for (const m of intro.matchAll(/__MINIMAX_H3_REF_(\d+)__/g)) {
    if (voiceNums.has(Number(m[1]))) return true;
  }
  return false;
}

// Unified handler for 「...」 and <d>...</d> dialogue lines.
export function transformPrompt(prompt, dialogueField) {
  const voiceRefs = extractVoiceRefs(prompt);
  const re = /「([^」]+)」|<d>([\s\S]*?)<\/d>/g;
  let m;
  const edits = [];
  while ((m = re.exec(prompt))) {
    const lineStart = m.index;
    const isCJK = m[1] !== undefined;
    const text = isCJK ? m[1] : m[2];
    const marker = isCJK ? '「' : '<d>';
    if (introAlreadyBound(prompt, lineStart, voiceRefs)) continue;
    const sp = resolveSpeaker(prompt, dialogueField, lineStart, text, !isCJK);
    if (!sp.name) continue;
    const ref = refForSpeaker(voiceRefs, sp.name);
    const phrase = voicePhrase(sp.name, ref);
    const before = prompt.slice(0, lineStart);
    let from, replacement;
    if (isCJK) {
      const colonMatch = before.match(/:\s*(?:<d>\s*)?$/);
      if (colonMatch) {
        from = lineStart - colonMatch[0].length;
        const hadD = /<d>/.test(colonMatch[0]);
        replacement = ` ${phrase}: ${hadD ? '<d> ' : ''}`;
      } else {
        from = lineStart;
        replacement = `${phrase}, `;
      }
    } else {
      // For <d>, insert the voice phrase as a lead-in clause right before the tag.
      from = lineStart;
      replacement = `${phrase}, `;
    }
    edits.push({ from, to: lineStart, text: replacement, name: sp.name, ref, source: sp.source, format: isCJK ? 'CJK' : '<d>' });
  }
  let out = prompt;
  for (const e of [...edits].reverse()) out = out.slice(0, e.from) + e.text + out.slice(e.to);
  return { out, edits };
}

// ---------- main ----------
const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isMain) {
  const db = new DatabaseSync('data/ic.db', { readOnly: true });
  const rows = db.prepare("SELECT id,project_id,chapter,idx,dialogue,video_prompt FROM shots WHERE project_id LIKE '1b951fb2%' AND (video_prompt LIKE '%「%' OR video_prompt LIKE '%<d>%') ORDER BY chapter, idx").all();
  db.close();

  let changed = 0, skipped = 0, totalLines = 0, noRef = 0;
  const logs = [];
  for (const r of rows) {
    const prompt = String(r.video_prompt || '');
    const { out, edits } = transformPrompt(prompt, r.dialogue);
    totalLines += (prompt.match(/「/g) || []).length + (prompt.match(/<d>/g) || []).length;
    if (!edits.length) { skipped++; continue; }
    logs.push(`\n[${r.chapter} idx=${r.idx}] edits=${edits.length}`);
    for (const e of edits) {
      if (!e.ref) noRef++;
      logs.push(`   + ${e.format} ${e.name}${e.ref ? ` R${e.ref}` : ' (no ref)'} [${e.source}]: ${e.text.trim()}`);
    }
    changed++;
    if (APPLY) withWriteContext('fix-dialogue-voice-binding', () => Shots.update(r.id, { video_prompt: out, video_prompt_used: OUTDATED }));
  }

  if (APPLY) logs.unshift('BACKUP ' + backup());
  console.log(logs.join('\n'));
  console.log('\n---');
  console.log((APPLY ? 'APPLY' : 'DRY-RUN') + ` prompts=${rows.length} dialogueLines=${totalLines} changed=${changed} skipped=${skipped} noRefLines=${noRef}`);

  if (APPLY) {
    const chk = new DatabaseSync('data/ic.db', { readOnly: true });
    const dirty = chk.prepare("SELECT COUNT(*) c FROM shots WHERE video_prompt_used=?").get(OUTDATED).c;
    const notDirty = chk.prepare("SELECT COUNT(*) c FROM shots WHERE project_id LIKE '1b951fb2%' AND (video_prompt LIKE '%「%' OR video_prompt LIKE '%<d>%') AND video_prompt_used<>?").get(OUTDATED).c;
    chk.close();
    console.log(`dirty(${OUTDATED})=${dirty} targetNotDirty=${notDirty}`);
  }
}
