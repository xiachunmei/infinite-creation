// 技能 / 参考文件混合路由：规则预筛 → 轻量 LLM 重排 → 预算裁剪 → 市场覆盖。
// 索引由 scripts/build-skill-routing-index.mjs 生成；本模块不在运行时递归扫描技能目录。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { llmChat, extractJson } from '../core/llm.js';
import { logger } from '../core/logger.js';
import { applyMarketOverride, loadSkill, DOMESTIC_SKILL_OVERRIDE } from './skill-engine.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const INDEX_FILE = path.join(ROOT, 'lib', 'agent', 'generated', 'skill-routing-index.json');
const DEFAULT_CONFIG = {
  enabled: true,
  rerank: true,
  maxSkills: 6,
  maxRefChunks: 12,
  maxChars: 18000,
  maxCandidates: { skills: 30, refs: 60 },
  cacheTtlMs: 10 * 60 * 1000,
  rerankTimeoutMs: 20000,
  rerankMaxTokens: 900,
  highConfidenceSkipRerank: true,
  highConfidenceSkillScore: 18,
  highConfidenceRefScore: 12,
  rerankFailureThreshold: 2,
  rerankFailureWindowMs: 5 * 60 * 1000,
  rerankCooldownMs: 10 * 60 * 1000,
  batchMaxChars: 24000,
};

let indexCache = null;
const routeCache = new Map();

export function getSkillRoutingIndex() {
  if (indexCache) return indexCache;
  try {
    indexCache = JSON.parse(fs.readFileSync(INDEX_FILE, 'utf8'));
  } catch (e) {
    throw new Error('技能路由索引不可用，请运行 pnpm skills:route-index：' + (e?.message || e));
  }
  return indexCache;
}

export function getSkillRoutingConfig(cfg) {
  const raw = cfg?.skillRouting || {};
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    maxCandidates: { ...DEFAULT_CONFIG.maxCandidates, ...(raw.maxCandidates || {}) },
  };
}

const escapeRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function termHits(text, terms) {
  let hits = 0;
  const lower = String(text || '').toLowerCase();
  for (const raw of terms || []) {
    const term = String(raw || '').trim();
    if (!term) continue;
    if (/[\u4e00-\u9fff]/.test(term)) {
      if (lower.includes(term.toLowerCase())) hits += term.length > 1 ? 2 : 1;
      continue;
    }
    const re = new RegExp('(?:^|[^a-z])' + escapeRe(term.toLowerCase()) + '(?![a-z])');
    if (re.test(lower)) hits += term.includes(' ') ? 3 : 2;
  }
  return hits;
}

function stageAllowed(stage, entry) {
  return (entry.stages || []).includes(stage) || (entry.stages || []).includes('pipeline');
}

function marketAllowed(market, entry) {
  return entry.market === 'all' || entry.market === market;
}

function coerceMarket(market) {
  return market === 'domestic' ? 'domestic' : 'overseas';
}

// 纯函数预筛：即便 LLM 不可用也能稳定给出可用候选。
export function prefilterSkillCandidates({ index, market, stage, focusText, config }) {
  const m = coerceMarket(market);
  const text = String(focusText || '');
  const skills = [];
  const refs = [];
  for (const entry of index.skills || []) {
    if (!marketAllowed(m, entry) || !stageAllowed(stage, entry)) continue;
    const nameHits = termHits(text, entry.triggersZh) + termHits(text, entry.triggersEn) + termHits(text, [entry.name]);
    const descHits = termHits(text, [entry.description]) ? 1 : 0;
    const explicitStage = (entry.stages || []).includes(stage);
    const isPipelineDefault = (entry.stages || []).includes('pipeline');
    const stageBonus = explicitStage ? 3 : 0;
    const score = nameHits * 2 + descHits + stageBonus + (entry.priority || 5);
    if (!nameHits && (entry.requireTrigger || (!explicitStage && !isPipelineDefault))) continue;
    skills.push({ id: entry.name, name: entry.name, score, nameHits, stageBonus, reason: nameHits ? `命中 ${nameHits} 个技能触发词` : '阶段默认技能', stages: entry.stages, priority: entry.priority || 5 });
    for (const chunk of entry.references || []) {
      const zhHits = termHits(text, chunk.triggersZh);
      const enHits = termHits(text, chunk.triggersEn);
      const summaryHits = termHits(text, [chunk.summary]) ? 1 : 0;
      const refScore = zhHits * 2 + enHits * 2 + summaryHits + (chunk.priority || 5);
      if (!zhHits && !enHits && !summaryHits) continue;
      refs.push({
        id: `${entry.name}::${chunk.path}::${chunk.section}`,
        skill: entry.name,
        path: chunk.path,
        section: chunk.section,
        summary: chunk.summary,
        score: refScore,
        hits: zhHits + enHits,
        priority: chunk.priority || 5,
        chars: chunk.chars || 0,
        reason: zhHits || enHits ? `命中 ${zhHits + enHits} 个参考触发词` : '参考用途与上下文相关',
      });
    }
  }
  skills.sort((a, b) => b.score - a.score || (a.name < b.name ? -1 : 1));
  refs.sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : 1));
  const topSkills = skills.slice(0, config.maxCandidates.skills);
  const topRefs = refs.slice(0, config.maxCandidates.refs);
  const highConfidence = topSkills.some((s) => (s.priority || 5) >= 9 && s.nameHits > 0 && s.score >= (config.highConfidenceSkillScore || 18))
    || topRefs.some((r) => (r.priority || 5) >= 9 && r.hits > 0 && r.score >= (config.highConfidenceRefScore || 12));
  return {
    skills: topSkills,
    refs: topRefs,
    totalSkills: skills.length,
    totalRefs: refs.length,
    highConfidence,
    maxSkillScore: topSkills[0]?.score || 0,
    maxRefScore: topRefs[0]?.score || 0,
  };
}

function buildRerankMessages({ stage, focusText, candidates, config }) {
  const skillLines = candidates.skills.map((s) => `- ${s.name} [${s.score}] ${s.reason}`).join('\n');
  const refLines = candidates.refs.map((r) => `- ${r.id} [${r.score}] ${String(r.summary || '').slice(0, 140)}`).join('\n');
  const system = [
    'You are a skill router. Select only the skills and reference sections actually needed for the current stage.',
    `Stage: ${stage}. Budget: at most ${config.maxSkills} skills and ${config.maxRefChunks} reference sections.`,
    'Return only JSON: {"skills":[{"name":"...","reason":"..."}],"references":[{"id":"...","reason":"..."}]}.',
    'Use only IDs from the candidate list. Prefer specific, high-signal references over generic ones. Do not invent names.',
  ].join('\n');
  const user = ['Context text:', String(focusText || '').slice(0, 6000), '', 'Candidate skills:', skillLines || '(none)', '', 'Candidate references:', refLines || '(none)'].join('\n');
  return [{ role: 'system', content: system }, { role: 'user', content: user }];
}

function resolveRefId(rawId, candidates) {
  const id = String(rawId || '').trim();
  if (!id) return '';
  if (candidates.refs.some((r) => r.id === id)) return id;
  const tail = id.split('::').slice(-2).join('::');
  const byTail = candidates.refs.find((r) => r.id.endsWith(tail));
  if (byTail) return byTail.id;
  const byPath = candidates.refs.find((r) => r.path === id || r.path.endsWith('/' + id));
  return byPath ? byPath.id : '';
}

async function rerankCandidates({ cfg, stage, focusText, candidates, config }) {
  if (!config.rerank || !cfg?.llm?.baseUrl) return null;
  try {
    const messages = buildRerankMessages({ stage, focusText, candidates, config });
    const out = await llmChat(cfg.llm, messages, {
      json: true,
      temperature: 0.1,
      maxTokens: config.rerankMaxTokens,
      timeoutMs: config.rerankTimeoutMs,
    });
    const data = extractJson(out.content || '{}');
    const skillNames = new Set(candidates.skills.map((s) => s.name));
    const skills = (Array.isArray(data.skills) ? data.skills : [])
      .map((s) => ({ name: String(s?.name || '').trim(), reason: String(s?.reason || 'LLM 选中') }))
      .filter((s) => skillNames.has(s.name))
      .slice(0, config.maxSkills);
    const refById = new Map(candidates.refs.map((r) => [r.id, r]));
    const references = dedupeRefs((Array.isArray(data.references) ? data.references : [])
      .map((r) => ({ id: resolveRefId(r?.id, candidates), reason: String(r?.reason || 'LLM 选中') }))
      .filter((r) => r.id && refById.has(r.id))
      .map((r) => ({ ...refById.get(r.id), reason: r.reason })))
      .slice(0, config.maxRefChunks);
    if (!skills.length && !references.length) return { failed: true, reason: 'invalid-selection' };
    return {
      skills: skills.map((s) => ({ ...candidates.skills.find((x) => x.name === s.name), reason: s.reason })),
      refs: references,
      deterministic: false,
      failed: false,
    };
  } catch (e) {
    const reason = e?.name === 'TimeoutError' || /超时|timeout/i.test(e?.message || '') ? 'timeout' : 'error';
    logger.warn('技能路由 LLM 重排失败，使用确定性排序：' + (e?.message || e), { stage, reason });
    return { failed: true, reason };
  }
}

function dedupeRefs(refs, perFile = 2) {
  const counts = new Map();
  const out = [];
  for (const ref of refs || []) {
    const n = counts.get(ref.path) || 0;
    if (n >= perFile) continue;
    counts.set(ref.path, n + 1);
    out.push(ref);
  }
  return out;
}

function deterministicSelection(candidates, config) {
  const skills = candidates.skills.slice(0, config.maxSkills);
  const selectedSkills = new Set(skills.map((s) => s.name));
  const refs = dedupeRefs(candidates.refs.filter((r) => selectedSkills.has(r.skill))).slice(0, config.maxRefChunks);
  return { skills, refs, deterministic: true };
}

function cacheKey({ ctx, stage, focusText, chapterTitle, config }) {
  const payload = [
    ctx?.projectId || '',
    coerceMarket(ctx?.project?.drama_market),
    stage,
    chapterTitle || '',
    crypto.createHash('sha256').update(String(focusText || '')).digest('hex'),
    getSkillRoutingIndex().version,
    ctx?.cfg?.llm?.model || '',
    JSON.stringify(config),
  ].join('\u0001');
  return crypto.createHash('sha256').update(payload).digest('hex').slice(0, 24);
}

const rerankBreakers = new Map();

function breakerState(ctx, stage, config) {
  const key = (ctx?.projectId || 'global') + '|' + stage;
  const now = Date.now();
  const state = rerankBreakers.get(key);
  if (!state) return { key, failures: 0, firstAt: 0, until: 0 };
  if (state.until && state.until > now) return { ...state, key, cooling: true };
  if (state.firstAt && now - state.firstAt > (config.rerankFailureWindowMs || 300000)) {
    return { key, failures: 0, firstAt: 0, until: 0 };
  }
  return { ...state, key };
}

function shouldRerank({ ctx, stage, candidates, config, useLlm }) {
  if (!useLlm || !config.rerank) return false;
  const state = breakerState(ctx, stage, config);
  if (state.cooling) return false;
  if (config.highConfidenceSkipRerank && candidates.highConfidence) return false;
  return true;
}

function recordRerankResult(ctx, stage, config, ranked) {
  const state = breakerState(ctx, stage, config);
  if (ranked && !ranked.failed) {
    rerankBreakers.delete(state.key);
    return;
  }
  const now = Date.now();
  const failures = (state.firstAt && now - state.firstAt <= (config.rerankFailureWindowMs || 300000) ? state.failures : 0) + 1;
  const until = failures >= (config.rerankFailureThreshold || 2) ? now + (config.rerankCooldownMs || 600000) : 0;
  rerankBreakers.set(state.key, { failures, firstAt: state.firstAt || now, until });
}

/**
 * 计算当前阶段需要的技能与参考块。
 * @returns {Promise<{skills:Array,refs:Array,deterministic:boolean,cacheHit:boolean,dropped:number,elapsedMs:number,disabled:boolean}>}
 */
export async function routeSkills({ ctx, stage = 'pipeline', focusText = '', chapterTitle = '', useLlm = true } = {}) {
  const started = Date.now();
  const config = getSkillRoutingConfig(ctx?.cfg);
  if (config.enabled === false) {
    return { skills: [], refs: [], deterministic: true, cacheHit: false, dropped: 0, elapsedMs: 0, disabled: true };
  }
  const key = cacheKey({ ctx, stage, focusText, chapterTitle, config });
  const cached = routeCache.get(key);
  if (cached && (Date.now() - cached.at) < config.cacheTtlMs) {
    return { ...cached.result, cacheHit: true, elapsedMs: Date.now() - started };
  }
  const index = getSkillRoutingIndex();
  const market = coerceMarket(ctx?.project?.drama_market);
  const candidates = prefilterSkillCandidates({ index, market, stage, focusText, config });
  const attemptRerank = shouldRerank({ ctx, stage, candidates, config, useLlm });
  const ranked = attemptRerank
    ? (await rerankCandidates({ cfg: ctx?.cfg, stage, focusText, candidates, config }))
    : null;
  if (attemptRerank) recordRerankResult(ctx, stage, config, ranked);
  const selected = ranked && !ranked.failed ? ranked : deterministicSelection(candidates, config);
  const dropped = candidates.skills.length + candidates.refs.length - selected.skills.length - selected.refs.length;
  const result = {
    skills: selected.skills,
    refs: selected.refs,
    deterministic: selected.deterministic !== false,
    cacheHit: false,
    dropped: Math.max(0, dropped),
    elapsedMs: Date.now() - started,
    disabled: false,
    rerankAttempted: attemptRerank,
    rerankFailed: !!(ranked?.failed),
    highConfidence: !!candidates.highConfidence,
  };
  routeCache.set(key, { at: Date.now(), result });
  logger.info('技能路由完成', {
    projectId: ctx?.projectId || '',
    stage,
    market,
    selectedSkills: result.skills.map((s) => s.name),
    selectedRefs: result.refs.length,
    candidates: candidates.skills.length + candidates.refs.length,
    deterministic: result.deterministic,
    elapsedMs: result.elapsedMs,
    highConfidence: candidates.highConfidence,
    rerankAttempted: result.rerankAttempted,
    rerankFailed: result.rerankFailed,
  });
  return result;
}

// 一次请求多个阶段；各阶段复用同一份 focusText/上下文，避免模型逐阶段重复发起工具调用。
export async function routeSkillsBatch({ ctx, stages = ['pipeline'], focusText = '', chapterTitle = '', useLlm = true } = {}) {
  const started = Date.now();
  const list = [...new Set((Array.isArray(stages) ? stages : [stages]).map((s) => String(s).trim()).filter(Boolean))];
  const results = {};
  for (const stage of list) {
    results[stage] = await routeSkills({ ctx, stage, focusText, chapterTitle, useLlm });
  }
  return { results, stages: list, elapsedMs: Date.now() - started };
}

// 把路由结果渲染为可注入系统提示的文本；内容按预算裁剪，且国内模式统一追加覆盖条款。
export function renderSkillRoutingPackage(result, { market = 'overseas', maxChars = DEFAULT_CONFIG.maxChars, stage = 'pipeline' } = {}) {
  if (!result || (!result.skills?.length && !result.refs?.length)) return '';
  const domestic = coerceMarket(market) === 'domestic';
  const header = `[STAGE SKILL PACKAGE — stage=${stage}, market=${coerceMarket(market)}]`;
  const parts = [domestic ? header + '\n\n' + DOMESTIC_SKILL_OVERRIDE : header];
  if (parts[0].length > maxChars) parts[0] = parts[0].slice(0, maxChars);
  let used = parts[0].length;
  const push = (block) => {
    const separator = parts.length ? '\n\n' : '';
    const room = maxChars - used - separator.length;
    if (room <= 0) return false;
    const suffix = '\n…（预算截断）';
    const text = block.length > room
      ? block.slice(0, Math.max(0, room - suffix.length)) + suffix
      : block;
    parts.push(text);
    used += separator.length + text.length;
    return true;
  };
  for (const skill of result.skills || []) {
    const loaded = loadSkill(skill.name, market);
    if (!loaded) continue;
    const body = String(loaded.body || '').slice(0, Math.min(6000, Math.max(1200, maxChars >> 2)));
    push(`<skill_content name="${loaded.name}">\n${body}\n</skill_content>`);
  }
  for (const ref of result.refs || []) {
    let content = '';
    try { content = fs.readFileSync(path.join(ROOT, ref.path), 'utf8'); } catch { continue; }
    content = applyMarketOverride(content, market);
    const cap = Math.min(8000, Math.max(1200, maxChars >> 1));
    push(`<reference_content skill="${ref.skill}" path="${ref.path}" section="${ref.section}">\n${content.slice(0, cap)}\n</reference_content>`);
  }
  return parts.length > 1 ? parts.join('\n\n') : '';
}

export function clearSkillRoutingCache() {
  routeCache.clear();
}
