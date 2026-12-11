import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const {
  getSkillRoutingIndex, getSkillRoutingConfig, prefilterSkillCandidates,
  routeSkills, routeSkillsBatch, renderSkillRoutingPackage, clearSkillRoutingCache,
} = await import('../lib/agent/skill-router.js');
const { marketToolDefinitions, runTool } = await import('../lib/agent/tools.js');
const { buildSystemPrompt } = await import('../lib/agent/agent-loop.js');
const { getCombatRoutingContract } = await import('../lib/core/prompts.js');

const ctx = (market = 'domestic', overrides = {}) => ({
  projectId: 'routing-test',
  chapter: '第1章',
  project: { drama_market: market, style: '' },
  cfg: {
    llm: { baseUrl: '', model: 'offline' },
    skillRouting: { rerank: true, ...overrides },
  },
});

function walkRefs(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, ent.name);
    if (ent.isDirectory()) walkRefs(abs, out);
    else if (/\.(md|txt)$/i.test(ent.name)) out.push(path.relative(ROOT, abs).split(path.sep).join('/'));
  }
  return out;
}

test('skill routing index covers every installed reference', () => {
  const index = getSkillRoutingIndex();
  assert.ok(index.skills.length >= 50);
  assert.ok(index.referenceFiles.length >= 200);
  const disk = [];
  for (const ent of fs.readdirSync(path.join(ROOT, 'skills'), { withFileTypes: true })) {
    if (ent.isDirectory()) walkRefs(path.join(ROOT, 'skills', ent.name, 'references'), disk);
  }
  const indexed = new Set(index.referenceFiles);
  for (const file of disk) assert.ok(indexed.has(file), 'reference 未进入索引：' + file);
  const paths = new Set(index.referenceFiles);
  for (const skill of index.skills) {
    for (const chunk of skill.references) assert.ok(paths.has(chunk.path), 'chunk 指向未知文件：' + chunk.path);
  }
});

test('domestic Chinese triggers select combat trio and hand anatomy reference', async () => {
  clearSkillRoutingCache();
  const result = await routeSkills({ ctx: ctx('domestic'), stage: 'storyboard', focusText: '剑阵对决，狼人扑咬，手部特写施法' });
  const names = result.skills.map((s) => s.name);
  assert.ok(names.includes('sd-combat-engine'), '中文打戏应命中 sd-combat-engine，实际：' + names.join(','));
  assert.ok(names.includes('short-drama-director'));
  assert.ok(result.refs.some((r) => /hand-gesture-anatomy-lock\.md/.test(r.path)), '手部特写应路由到手部解剖锁');
  assert.equal(result.deterministic, true);
});

test('English triggers work in both markets', async () => {
  clearSkillRoutingCache();
  const result = await routeSkills({ ctx: ctx('overseas'), stage: 'video_prompt', focusText: 'sword duel, werewolf claws, spellcasting hand close-up' });
  const names = result.skills.map((s) => s.name);
  assert.ok(names.includes('sd-combat-engine'), '英文打戏应命中 sd-combat-engine，实际：' + names.join(','));
  assert.ok(result.refs.some((r) => /hand-gesture-anatomy-lock\.md/.test(r.path)));
});

test('rule prefilter supports R1/R2/R3 and keeps market isolation', () => {
  const index = getSkillRoutingIndex();
  const config = getSkillRoutingConfig(ctx('domestic').cfg);
  const r1 = prefilterSkillCandidates({ index, market: 'domestic', stage: 'storyboard', focusText: '写实拳脚近身格斗', config });
  const r3 = prefilterSkillCandidates({ index, market: 'domestic', stage: 'video_prompt', focusText: '玄幻修仙法术剑阵大招', config });
  assert.ok(r1.skills.some((s) => s.name === 'sd-real-engine'));
  assert.ok(r3.skills.some((s) => s.name === 'sd-xuanhuan-engine'));
  assert.ok(!r3.skills.some((s) => s.name === 'sd-overseas-engine'));
});

test('LLM disabled falls back to deterministic ranking and cache reuses result', async () => {
  clearSkillRoutingCache();
  const first = await routeSkills({ ctx: ctx('domestic'), stage: 'storyboard', focusText: '剑阵对决' });
  assert.equal(first.deterministic, true);
  const second = await routeSkills({ ctx: ctx('domestic'), stage: 'storyboard', focusText: '剑阵对决' });
  assert.equal(second.cacheHit, true);
  assert.deepEqual(second.skills.map((s) => s.name), first.skills.map((s) => s.name));
});

test('LLM rerank failure falls back to deterministic ranking', async () => {
  clearSkillRoutingCache();
  const offline = ctx('domestic');
  offline.cfg.llm.baseUrl = 'http://127.0.0.1:1/v1';
  offline.cfg.skillRouting.rerankTimeoutMs = 200;
  const result = await routeSkills({ ctx: offline, stage: 'storyboard', focusText: '剑阵对决' });
  assert.equal(result.deterministic, true);
  assert.ok(result.skills.length > 0);
});

test('rendered package respects market override and character budget', async () => {
  clearSkillRoutingCache();
  const result = await routeSkills({ ctx: ctx('domestic'), stage: 'storyboard', focusText: '剑阵对决，手部特写' });
  const domestic = renderSkillRoutingPackage(result, { market: 'domestic', stage: 'storyboard', maxChars: 4000 });
  assert.ok(domestic.length <= 4000);
  assert.match(domestic, /DOMESTIC MARKET OVERRIDE/);
  assert.match(domestic, /STAGE SKILL PACKAGE/);
  const overseas = renderSkillRoutingPackage(result, { market: 'overseas', stage: 'storyboard', maxChars: 4000 });
  assert.ok(!overseas.includes('DOMESTIC MARKET OVERRIDE'));
});

test('route_skills tool is exposed and callable', async () => {
  for (const market of ['overseas', 'domestic']) {
    const defs = marketToolDefinitions(market);
    assert.ok(defs.some((t) => t.function.name === 'route_skills'));
  }
  const out = await runTool(ctx('domestic'), 'route_skills', { stage: 'storyboard', focus: '剑阵对决，手部特写' });
  const text = typeof out === 'string' ? out : JSON.stringify(out);
  assert.match(text, /sd-combat-engine/);
});

test('routing disabled keeps original prompt behavior', async () => {
  const disabled = await routeSkills({ ctx: ctx('overseas', { enabled: false }), stage: 'storyboard', focusText: 'sword duel' });
  assert.equal(disabled.disabled, true);
  assert.deepEqual(disabled.skills, []);
  const prompt = buildSystemPrompt({ ctx: ctx('overseas', { enabled: false }) });
  assert.ok(prompt.includes(getCombatRoutingContract('overseas')));
});

test('high-confidence routing skips rerank and stays fast', async () => {
  clearSkillRoutingCache();
  const eager = ctx('domestic');
  eager.cfg.llm.baseUrl = 'http://127.0.0.1:1/v1';
  const result = await routeSkills({ ctx: eager, stage: 'storyboard', focusText: '剑阵对决，狼人扑咬，手部特写施法' });
  assert.equal(result.highConfidence, true);
  assert.equal(result.rerankAttempted, false);
  assert.equal(result.deterministic, true);
  assert.ok(result.elapsedMs < 2000);
  assert.ok(result.skills.some((s) => s.name === 'sd-combat-engine'));
});

test('batch routing returns one result per requested stage', async () => {
  clearSkillRoutingCache();
  const stages = ['script', 'storyboard', 'video_prompt'];
  const batch = await routeSkillsBatch({ ctx: ctx('domestic'), stages, focusText: '剑阵对决' });
  assert.deepEqual(batch.stages, stages);
  for (const stage of stages) {
    assert.ok(batch.results[stage], '缺少阶段结果：' + stage);
    assert.ok(batch.results[stage].skills.length > 0);
  }
});

test('rerank circuit breaker cools down after repeated failures', async () => {
  clearSkillRoutingCache();
  const failing = ctx('domestic');
  failing.projectId = 'rerank-breaker-test';
  failing.cfg.llm.baseUrl = 'http://127.0.0.1:1/v1';
  failing.cfg.skillRouting.rerankTimeoutMs = 200;
  const first = await routeSkills({ ctx: failing, stage: 'qc', focusText: '' });
  const second = await routeSkills({ ctx: failing, stage: 'qc', focusText: '普通章节' });
  const third = await routeSkills({ ctx: failing, stage: 'qc', focusText: '常规质检' });
  assert.equal(first.rerankAttempted, true);
  assert.equal(first.rerankFailed, true);
  assert.equal(second.rerankAttempted, true);
  assert.equal(third.rerankAttempted, false, '连续失败达到阈值后应熔断');
  assert.equal(third.deterministic, true);
});
