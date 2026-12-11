#!/usr/bin/env node
// 扫描 skills/** 生成技能/参考文件的机器可读路由索引。
// 不修改技能文档；只抽取 frontmatter description、触发段落、references “何时读”表格与标题分块。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { SKILL_ROUTING_STAGES, defaultSkillPipeline } from '../lib/shared/index.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKILLS_DIR = path.join(ROOT, 'skills');
const OUT_DIR = path.join(ROOT, 'lib', 'agent', 'generated');
const OUT_FILE = path.join(OUT_DIR, 'skill-routing-index.json');
const OVERRIDES_FILE = path.join(ROOT, 'lib', 'agent', 'skill-routing-overrides.json');
const REF_EXT = /\.(md|txt)$/i;

const STAGE_PATTERNS = [
  ['pipeline', /pipeline|全流程|总控|导演套装|novel-to-video|short-drama-director/i],
  ['novel', /webnovel|小说|网文|大纲|章纲|卷纲|novel/i],
  ['script', /script|剧本|编剧|screenplay|台词/i],
  ['character', /character|人物|角色|立绘/i],
  ['prop', /prop|道具/i],
  ['scene', /scene|场景|环境|美术/i],
  ['costume', /costume|wardrobe|换装|服装/i],
  ['age', /age|年龄|时期/i],
  ['voice', /voice|tts|音色|配音|口播/i],
  ['storyboard', /storyboard|分镜|站位|blocking|打戏|武打|动作/i],
  ['video_prompt', /video|h3|seedance|prompt|提示词|cinemat|运镜|animation|特效/i],
  ['music', /music|lyrics|歌词|配乐|bgm/i],
  ['qc', /quality|质检|机检|validate|check|自检/i],
];

const rel = (abs) => path.relative(ROOT, abs).split(path.sep).join('/');
const read = (abs) => { try { return fs.readFileSync(abs, 'utf8'); } catch { return ''; } };
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const collapse = (s) => String(s || '').replace(/\s+/g, ' ').trim();

function cleanCell(s) {
  return collapse(String(s || '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[`*_]/g, '')
    .replace(/^【[^】]*】\s*/, '')
    .replace(/^\s*[-*•>]\s*/, ''));
}

function discoverReferenceFiles() {
  const out = [];
  for (const ent of fs.readdirSync(SKILLS_DIR, { withFileTypes: true })) {
    if (!ent.isDirectory()) continue;
    const dir = path.join(SKILLS_DIR, ent.name);
    const refsDir = path.join(dir, 'references');
    if (fs.existsSync(refsDir)) out.push(...walkFiles(refsDir).map(rel));
  }
  return [...new Set(out)].sort();
}

function splitTerms(raw) {
  const out = new Set();
  const source = String(raw || '');
  const bracketed = source.match(/[（(【]([^）)】]{1,48})[）)】]/g) || [];
  const expanded = [source, ...bracketed.map((b) => b.slice(1, -1))].join(' ');
  for (const piece of expanded.split(/[、，,；;|/＋+·\n]+|\s{2,}|——/)) {
    const cleaned = cleanCell(piece)
      .replace(/^[(（【「][^)）】」]*[)）】」]\s*/, '')
      .replace(/[：:]\s*.*$/, '')
      .replace(/[。！!？?]+$/, '')
      .trim();
    // 中文短语按空格再切一次（英文短语保留空格，避免把 close-up 之类拆散）。
    const parts = /[\u4e00-\u9fff]/.test(cleaned) ? cleaned.split(/\s+/) : [cleaned];
    for (const term of parts) {
      const t = term.trim();
      if (t.length >= 1 && t.length <= 48 && !/^[\-–—*•]+$/.test(t)) out.add(t);
    }
  }
  return [...out];
}

const isZh = (s) => /[\u4e00-\u9fff]/.test(s);
const isEn = (s) => /[a-z]/i.test(s);

function parseFrontmatter(text) {
  const m = /^---\s*\n([\s\S]*?)\n---\s*\n?/.exec(text || '');
  if (!m) return {};
  const meta = {};
  for (const line of m[1].split(/\r?\n/)) {
    const idx = line.indexOf(':');
    if (idx <= 0) continue;
    const k = line.slice(0, idx).trim();
    let v = line.slice(idx + 1).trim();
    v = v.replace(/^['"]|['"]$/g, '');
    meta[k] = v;
  }
  return meta;
}

function extractTriggers(text, description) {
  const zh = new Set();
  const en = new Set();
  const add = (raw) => {
    for (const t of splitTerms(raw)) {
      if (isZh(t)) zh.add(t);
      if (isEn(t) && !isZh(t)) en.add(t.toLowerCase());
    }
  };
  add(description || '');
  for (const re of [/触发词[:：]?\s*([^\n。；;]+)/g, /triggers?\s*[:：]\s*([^\n]+)/gi]) {
    let m;
    while ((m = re.exec(description || text)) !== null) add(m[1]);
  }
  const lines = String(text || '').split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const h = /^(#{1,4})\s+(.*)$/.exec(lines[i]);
    if (!h || !/触发|调用时机|when\s+to\s+use|trigger/i.test(h[2])) continue;
    const level = h[1].length;
    for (let j = i + 1; j < lines.length; j++) {
      const next = /^(#{1,4})\s+/.exec(lines[j]);
      if (next && next[1].length <= level) break;
      if (/^\|/.test(lines[j])) continue;
      add(lines[j].replace(/^\s*[-*•>]\s*/, ''));
    }
  }
  return { triggersZh: [...zh], triggersEn: [...en] };
}

function inferStages(name, description, body) {
  const text = `${name} ${description || ''} ${String(body || '').slice(0, 6000)}`;
  const stages = new Set();
  for (const [stage, re] of STAGE_PATTERNS) if (re.test(text)) stages.add(stage);
  // 打戏三件套主战场是分镜与视频提示词，即使正文没写这些词也要能命中。
  if (/sd-(combat|real|xuanhuan)-engine/.test(name)) {
    stages.add('storyboard');
    stages.add('video_prompt');
  }
  if (!stages.size) stages.add('pipeline');
  return SKILL_ROUTING_STAGES.filter((s) => stages.has(s));
}

function marketOf(name, description) {
  if (name === 'sd-overseas-engine') return 'overseas';
  if (/国内剧|domestic\s+market/i.test(description || '')) return 'domestic';
  return 'all';
}

function walkFiles(dir) {
  const out = [];
  const walk = (d) => {
    let entries = [];
    try { entries = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const ent of entries) {
      const abs = path.join(d, ent.name);
      if (ent.isDirectory()) walk(abs);
      else if (REF_EXT.test(ent.name)) out.push(abs);
    }
  };
  walk(dir);
  return out;
}

function parseRefTable(text, refFiles) {
  const byBase = new Map();
  for (const f of refFiles) byBase.set(path.basename(f).toLowerCase(), f);
  const table = new Map();
  for (const line of String(text || '').split(/\r?\n/)) {
    if (!line.trim().startsWith('|')) continue;
    const cells = line.split('|').slice(1, -1).map(cleanCell);
    if (cells.length < 2) continue;
    const m = /([\w./-]+\.(?:md|txt))/i.exec(cells[0]);
    if (!m) continue;
    const abs = byBase.get(path.basename(m[1]).toLowerCase());
    if (!abs) continue;
    table.set(rel(abs), { summary: cells[1], when: cells[2] || '' });
  }
  return table;
}

function chunkReference(abs, meta) {
  const text = read(abs);
  const sourcePath = rel(abs);
  const sections = [];
  let heading = '(full)';
  let buf = [];
  const push = () => {
    const content = buf.join('\n').trim();
    if (content) sections.push({ heading, content });
    buf = [];
  };
  for (const line of text.split(/\r?\n/)) {
    const h = /^(#{1,3})\s+(.+)$/.exec(line);
    if (h) { push(); heading = cleanCell(h[2]).slice(0, 80) || '(full)'; }
    buf.push(line);
  }
  push();
  if (!sections.length) sections.push({ heading: '(full)', content: text.trim() || '(empty)' });

  const maxChunks = text.length > 80000 ? 6 : text.length > 20000 ? 12 : 24;
  const grouped = [];
  const per = Math.max(1, Math.ceil(sections.length / maxChunks));
  for (let i = 0; i < sections.length; i += per) {
    const group = sections.slice(i, i + per);
    grouped.push({
      heading: group[0].heading,
      content: group.map((s) => s.content).join('\n\n'),
    });
  }

  return grouped.map((s, i) => {
    const headText = s.heading === '(full)' ? '' : s.heading;
    const intro = collapse(s.content).slice(0, 240);
    const summary = [meta?.summary, meta?.when, headText, intro].filter(Boolean).join(' | ').slice(0, 600);
    const headingSource = headText ? `# ${headText}\n` : '';
    const extracted = extractTriggers(headingSource + s.content.split('\n').slice(0, 12).join('\n'), meta?.summary || meta?.when || '');
    const triggersZh = new Set(extracted.triggersZh);
    const triggersEn = new Set(extracted.triggersEn);
    for (const t of splitTerms(headText)) {
      if (isZh(t)) triggersZh.add(t);
      else if (isEn(t)) triggersEn.add(t.toLowerCase());
    }
    return {
      path: sourcePath,
      section: grouped.length === 1 ? '(full)' : `${s.heading}#${i + 1}`,
      summary,
      triggersZh: [...triggersZh],
      triggersEn: [...triggersEn],
      chars: s.content.length,
      priority: meta?.when ? 7 : 5,
    };
  });
}

function loadOverrides() {
  try { return JSON.parse(read(OVERRIDES_FILE) || '{}'); } catch { return {}; }
}

function buildIndex() {
  const overrides = loadOverrides();
  const skillOverrides = overrides.skills || {};
  const refOverrides = overrides.references || {};
  const pipeline = defaultSkillPipeline().nodes;
  const defaultSkills = new Map();
  for (const [stage, node] of Object.entries(pipeline)) {
    for (const name of node.skills || []) {
      const prev = defaultSkills.get(name) || new Set();
      prev.add(stage);
      defaultSkills.set(name, prev);
    }
  }

  const skills = [];
  const referenceFiles = [];
  const allFiles = [];
  for (const ent of fs.readdirSync(SKILLS_DIR, { withFileTypes: true })) {
    if (!ent.isDirectory()) continue;
    const dir = path.join(SKILLS_DIR, ent.name);
    const skillMd = path.join(dir, 'SKILL.md');
    const skillCn = path.join(dir, 'SKILL.cn.md');
    const mainFile = fs.existsSync(skillMd) ? skillMd : (fs.existsSync(skillCn) ? skillCn : null);
    if (!mainFile) continue;

    const text = read(mainFile);
    const meta = parseFrontmatter(text);
    const name = meta.name || ent.name;
    const description = meta.description || '';
    const manual = skillOverrides[name] || {};
    const triggers = extractTriggers(text, description);
    const inferredStages = inferStages(name, description, text);
    for (const stage of defaultSkills.get(name) || []) if (!inferredStages.includes(stage)) inferredStages.push(stage);
    // 人工 stages 是覆盖而非追加，用来把误命中的技能从无关阶段移除。
    const stages = Array.isArray(manual.stages) && manual.stages.length
      ? SKILL_ROUTING_STAGES.filter((s) => manual.stages.includes(s))
      : inferredStages;

    const refsDir = path.join(dir, 'references');
    const refFiles = fs.existsSync(refsDir) ? walkFiles(refsDir) : [];
    const refTable = parseRefTable(text, refFiles);
    const references = [];
    for (const refAbs of refFiles) {
      const sourcePath = rel(refAbs);
      referenceFiles.push(sourcePath);
      allFiles.push(sourcePath);
      const tableMeta = refTable.get(sourcePath);
      const chunks = chunkReference(refAbs, tableMeta);
      for (const chunk of chunks) {
        const manualRef = refOverrides[sourcePath] || {};
        const merged = { ...chunk };
        if (manualRef.summary) merged.summary = manualRef.summary;
        if (manualRef.priority != null) merged.priority = manualRef.priority;
        if (Array.isArray(manualRef.triggersZh)) merged.triggersZh = [...new Set([...chunk.triggersZh, ...manualRef.triggersZh])];
        if (Array.isArray(manualRef.triggersEn)) merged.triggersEn = [...new Set([...chunk.triggersEn, ...manualRef.triggersEn.map((s) => String(s).toLowerCase())])];
        references.push(merged);
      }
    }

    allFiles.push(rel(mainFile));
    skills.push({
      name,
      dir: ent.name,
      path: rel(mainFile),
      description,
      triggersZh: [...new Set([...triggers.triggersZh, ...(manual.triggersZh || [])])],
      triggersEn: [...new Set([...triggers.triggersEn, ...(manual.triggersEn || []).map((s) => String(s).toLowerCase())])],
      stages,
      requireTrigger: !!manual.requireTrigger,
      priority: manual.priority != null ? manual.priority : (defaultSkills.has(name) ? 7 : 5),
      market: manual.market || marketOf(name, description),
      reason: manual.reason || '',
      chars: text.length,
      references,
    });
  }

  const hash = crypto.createHash('sha256');
  hash.update(sha(read(fileURLToPath(import.meta.url)))).update('\n');
  hash.update(sha(read(OVERRIDES_FILE))).update('\n');
  for (const file of [...allFiles].sort()) {
    hash.update(file).update('\0').update(sha(read(path.join(ROOT, file)))).update('\n');
  }
  return {
    version: hash.digest('hex').slice(0, 16),
    stages: SKILL_ROUTING_STAGES,
    skillCount: skills.length,
    referenceFileCount: referenceFiles.length,
    chunkCount: skills.reduce((n, s) => n + s.references.length, 0),
    referenceFiles: [...new Set(referenceFiles)].sort(),
    skills: skills.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)),
  };
}

function main() {
  const index = buildIndex();
  const indexed = new Set(index.referenceFiles);
  const diskRefs = discoverReferenceFiles();
  const uncovered = diskRefs.filter((p) => !indexed.has(p));
  if (uncovered.length) throw new Error('以下 reference 未进入索引：' + uncovered.slice(0, 5).join(', '));
  const missing = index.referenceFiles.filter((p) => !fs.existsSync(path.join(ROOT, p)));
  if (missing.length) throw new Error('索引包含不存在的 reference 文件：' + missing.slice(0, 5).join(', '));
  const text = JSON.stringify(index, null, 2) + '\n';
  if (process.argv.includes('--check')) {
    const current = read(OUT_FILE);
    if (!current) {
      console.error('缺少 ' + rel(OUT_FILE) + '，请先运行 node scripts/build-skill-routing-index.mjs');
      process.exit(1);
    }
    if (current !== text) {
      console.error('技能路由索引已过期，请重新生成：node scripts/build-skill-routing-index.mjs');
      process.exit(1);
    }
    console.log(`技能路由索引校验通过：${index.skillCount} skills / ${index.referenceFileCount} refs / ${index.chunkCount} chunks / v${index.version}`);
    return;
  }
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(OUT_FILE, text);
  console.log(`已生成 ${rel(OUT_FILE)}：${index.skillCount} skills / ${index.referenceFileCount} refs / ${index.chunkCount} chunks / v${index.version}`);
}

main();
