import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// 必须在首次 import lib/core 之前设置临时数据目录，绝不写真实 data/ic.db。
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'ic-market-'));
process.env.IC_DATA_DIR = TMP;

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const {
  Projects, Assets,
  getDramaMarket, getNarrativeContract, getVisualAestheticContract, getPromptContextContracts,
  ENGLISH_OUTPUT_CONTRACT, WESTERN_AESTHETIC_CONTRACT,
  buildScriptMessages, buildChapterScriptMessages, buildAssetPromptMessages,
  buildStoryboardMessages, fallbackAssetPrompt, fallbackVideoPrompt,
  buildAssetPromptCacheKey, buildPipelinePromptCacheKey, buildAssetPromptCache,
  buildVoiceCacheKey, buildVoiceRewriteCache, invalidateStyleDerivedAssets,
} = await import('../lib/core/index.js');
const { DRAMA_MARKETS, DEFAULT_DRAMA_MARKET } = await import('../lib/shared/index.js');
const { loadSkill, listSkills } = await import('../lib/agent/skill-engine.js');
const { marketToolDefinitions, TOOL_DEFINITIONS } = await import('../lib/agent/tools.js');
const { buildSystemPrompt, buildNovelSystemPrompt } = await import('../lib/agent/agent-loop.js');
const { routeSkills, routeSkillsBatch, renderSkillRoutingPackage, clearSkillRoutingCache } = await import('../lib/agent/skill-router.js');

const project = (overrides = {}) => ({ drama_market: 'overseas', style: 'test style', ...overrides });

test('drama_market: 默认海外、枚举校验、旧值兜底', () => {
  assert.deepEqual(DRAMA_MARKETS, ['overseas', 'domestic']);
  assert.equal(DEFAULT_DRAMA_MARKET, 'overseas');
  const p = Projects.create({ name: 'market-default-' + Date.now() });
  assert.equal(p.drama_market, 'overseas');
  const d = Projects.create({ name: 'market-domestic-' + Date.now(), drama_market: 'domestic' });
  assert.equal(d.drama_market, 'domestic');
  assert.throws(() => Projects.create({ name: 'bad-' + Date.now(), drama_market: 'japan' }), (e) => e.code === 'BAD_PROJECT_ENUM');
  assert.throws(() => Projects.update(d.id, { drama_market: 'bad' }), (e) => e.code === 'BAD_PROJECT_ENUM');
  assert.equal(getDramaMarket({ drama_market: 'bad' }), 'overseas');
  assert.equal(getDramaMarket(null), 'overseas');
});

test('契约层：海外复用原契约，国内使用中文叙事 + 东亚视觉', () => {
  assert.equal(getNarrativeContract('overseas'), ENGLISH_OUTPUT_CONTRACT);
  const overseasVisual = getVisualAestheticContract('overseas');
  assert.ok(overseasVisual.startsWith(WESTERN_AESTHETIC_CONTRACT), '海外视觉契约应保留原契约全文');
  assert.match(overseasVisual, /FACE INDIVIDUALITY/);
  const c = getPromptContextContracts(project({ drama_market: 'domestic' }));
  assert.equal(c.market, 'domestic');
  assert.equal(c.isDomestic, true);
  assert.match(c.narrativeContract, /小说正文、章节、剧本/);
  assert.match(c.narrativeContract, /保留原文中的中文人名/);
  assert.match(c.narrativeContract, /生成器提示词例外/);
  assert.match(c.visualAestheticContract, /东亚审美/);
});

test('小说与章节剧本：国内模式输出中文故事文本，不注入西方人名铁律', () => {
  const script = buildScriptMessages({ idea: '林晚在旧书店发现一封信', style: 'noir', market: 'domestic' })[0].content;
  assert.match(script, /中文漫剧/);
  assert.match(script, /人物名/);
  assert.match(script, /中文台词/);
  assert.ok(!script.includes('WESTERN-ENGLISH NAMES IRON RULE'));
  assert.ok(!script.includes('Do NOT preserve Chinese'));

  const chapter = buildChapterScriptMessages({ chapterTitle: '第一章', novel: '林晚推开木门。', mode: 'generate', market: 'domestic' });
  assert.match(chapter[0].content, /对白必须是口语化/);
  assert.match(chapter[1].content, /写出完整的中文剧本/);
  assert.ok(!chapter[0].content.includes('colloquial English'));
});

test('分镜中文、兜底视频提示词英文（台词中文）、东亚审美', () => {
  const board = buildStoryboardMessages([{ shot: 1, sub_shots: '0-2s: 林晚拿起信' }], 'noir', 'domestic')[0].content;
  assert.match(board, /dialogue: 人物名 \+ 中文台词/);
  assert.match(board, /角色名、对白、视觉描述、镜头与时间轴全部必须用中文/);
  assert.match(board, /VIDEO PROMPT \(exception/);
  assert.match(board, /中文视觉描述与镜头时间轴/);
  assert.match(board, /东亚审美/);

  const asset = buildAssetPromptMessages({ type: 'character', name: '林晚', description: '店主', style: 'noir', market: 'domestic' })[0].content;
  assert.match(asset, /素材提示词与 negative_prompt 必须用英文书写/);
  assert.match(asset, /东亚审美/);
  assert.ok(!asset.includes('WESTERN-ONLY OUTPUT'));
  assert.ok(!asset.includes('NEVER keep or romanize Chinese'));

  const fallback = fallbackAssetPrompt({ type: 'character', name: '林晚', description: '店主', market: 'domestic' });
  assert.match(fallback.prompt, /东亚五官/);
  assert.match(fallback.prompt, /符合故事时代/);
  assert.ok(!fallback.negative_prompt.includes('hanfu, qipao'));
  assert.match(fallbackVideoPrompt({ style: 'noir', market: 'domestic' }), /East Asian \/ Chinese visual aesthetic/);
  assert.ok(!fallbackVideoPrompt({ market: 'domestic' }).includes('Western-only aesthetic'));
});

test('海外默认不变：未传 market 时仍使用英文/欧美契约', () => {
  const script = buildScriptMessages({ idea: 'a story' })[0].content;
  assert.match(script, /Work Title/);
  assert.match(script, /WESTERN-ONLY OUTPUT/);
  const fallback = fallbackAssetPrompt({ type: 'character', name: 'Ethan', description: 'detective' });
  assert.match(fallback.negative_prompt, /hanfu, qipao/);
  assert.match(fallbackVideoPrompt({}), /Western-only aesthetic/);
});

test('缓存键与元数据纳入 drama_market', () => {
  const overseas = project({ drama_market: 'overseas' });
  const domestic = project({ drama_market: 'domestic' });
  const asset = { name: '林晚', description: '店主', prompt: 'a short prompt', category: 'character' };
  assert.notEqual(buildAssetPromptCacheKey({ asset, project: overseas }), buildAssetPromptCacheKey({ asset, project: domestic }));
  assert.notEqual(buildPipelinePromptCacheKey({ asset, project: overseas }), buildPipelinePromptCacheKey({ asset, project: domestic }));
  assert.notEqual(buildVoiceCacheKey({ asset, project: overseas, bibleBlock: '## 林晚' }), buildVoiceCacheKey({ asset, project: domestic, bibleBlock: '## 林晚' }));
  assert.equal(buildAssetPromptCache({ asset, project: domestic, cacheKey: 'k', prompt: 'p', negative_prompt: 'n' }).source_market, 'domestic');
  assert.equal(buildVoiceRewriteCache({ asset, project: domestic, cacheKey: 'k', text: '你好', voice_description: '成年女性' }).source_market, 'domestic');
});

test('市场切换失效：开启重出清产物，关闭时只清缓存', () => {
  const p = Projects.create({ name: 'market-invalidation-' + Date.now(), style: 'old' });
  const a = Assets.create(p.id, { category: 'character', name: 'Hero', description: 'hero', voice_desc: 'adult male' });
  Assets.update(a.id, {
    image_path: 'assets/character/hero.png', voice_ref: 'voices/hero.wav', status: 'done',
    params: { keep: 1, prompt_rewrite: { cache_key: 'old' }, voice_prompt_rewrite: { cache_key: 'old' } },
  });
  Assets.update((Assets.create(p.id, { category: 'music', name: 'BGM' })).id, { params: { caption_rewrite: { caption: 'old' } } });

  const cachedOnly = invalidateStyleDerivedAssets(p.id, { clearOutputs: false, reason: '市场模式变更' });
  assert.ok(cachedOnly.visual >= 1 && cachedOnly.voice >= 1 && cachedOnly.music >= 1);
  const heroCached = Assets.list(p.id).find((x) => x.id === a.id);
  assert.equal(heroCached.image_path, 'assets/character/hero.png');
  assert.equal(heroCached.status, 'done');
  assert.equal(heroCached.params.prompt_rewrite, undefined);
  assert.equal(heroCached.params.voice_prompt_rewrite, undefined);
  assert.equal(heroCached.params.keep, 1);

  const cleared = invalidateStyleDerivedAssets(p.id, { clearOutputs: true, reason: '市场模式变更' });
  const heroCleared = Assets.list(p.id).find((x) => x.id === a.id);
  assert.equal(heroCleared.image_path, '');
  assert.equal(heroCleared.voice_ref, '');
  assert.equal(heroCleared.status, 'pending');
  assert.ok(cleared.visual >= 1 && cleared.voice >= 1);
});

test('技能层：国内模式屏蔽海外技能并追加覆盖规则', () => {
  assert.equal(loadSkill('sd-overseas-engine', 'domestic'), null);
  assert.ok(loadSkill('sd-overseas-engine', 'overseas'));
  assert.ok(!listSkills('domestic').some((s) => s.name === 'sd-overseas-engine'));
  const novel = loadSkill('webnovel-writing', 'domestic');
  assert.match(novel.body, /DOMESTIC MARKET OVERRIDE/);
  assert.match(novel.body, /中文人名保留原名/);
  assert.ok(!loadSkill('webnovel-writing', 'overseas').body.includes('DOMESTIC MARKET OVERRIDE'));
});

test('工具描述：国内模式不再写死英文故事与欧美形象', () => {
  assert.equal(marketToolDefinitions('overseas'), TOOL_DEFINITIONS);
  const defs = marketToolDefinitions('domestic');
  const byName = Object.fromEntries(defs.map((t) => [t.function.name, JSON.stringify(t.function)]));
  assert.match(byName.set_chapter_script, /完整的中文剧本/);
  assert.ok(!byName.set_storyboard.includes('All dialogue and scene text must be English.'));
  assert.match(byName.design_voice, /中文音色描述/);
  assert.match(byName.design_outfits, /East Asian \/ Chinese costume variants/);
  assert.match(byName.novel_save_characters, /保留中文原名/);
});

test('Agent 系统提示：国内小说移除西方人名铁律', () => {
  const ctx = { project: project({ drama_market: 'domestic' }), cfg: {}, chapter: '' };
  const main = buildSystemPrompt({ ctx });
  assert.match(main, /\[国内剧分字段语言/);
  assert.match(main, /video_prompt（送 MiniMax H3）/);
  const novel = buildNovelSystemPrompt({ ctx });
  assert.match(novel, /CHINESE NAMES IRON RULE/);
  assert.ok(!novel.includes('[WESTERN-ENGLISH NAMES IRON RULE]'));
});

test('技能路由：国内模式屏蔽海外技能并追加覆盖条款', async () => {
  clearSkillRoutingCache();
  const base = { projectId: 'market-route', chapter: '第一章', cfg: { llm: { baseUrl: '', model: 'offline' } } };
  const routed = await routeSkills({ ctx: { ...base, project: project({ drama_market: 'domestic' }) }, stage: 'storyboard', focusText: '剑阵对决，手部特写施法' });
  assert.ok(!routed.skills.some((s) => s.name === 'sd-overseas-engine'));
  const pkg = renderSkillRoutingPackage(routed, { market: 'domestic', stage: 'storyboard', maxChars: 6000 });
  assert.match(pkg, /DOMESTIC MARKET OVERRIDE/);

  clearSkillRoutingCache();
  const batch = await routeSkillsBatch({
    ctx: { ...base, project: project({ drama_market: 'domestic' }) },
    stages: ['script', 'storyboard', 'video_prompt'],
    focusText: '剑阵对决，手部特写施法',
  });
  for (const stage of batch.stages) {
    assert.ok(!batch.results[stage].skills.some((s) => s.name === 'sd-overseas-engine'));
    const stagePkg = renderSkillRoutingPackage(batch.results[stage], { market: 'domestic', stage, maxChars: 3000 });
    assert.match(stagePkg, /DOMESTIC MARKET OVERRIDE/);
  }
});

test('小说转视频继承市场模式', () => {
  const source = read('app/api/projects/[id]/novel/import/route.js');
  assert.match(source, /drama_market: p\.drama_market \|\| 'overseas'/);
  const novel = Projects.create({ name: 'novel-' + Date.now(), type: 'novel', drama_market: 'domestic', idea: '中文创意' });
  const video = Projects.create({ name: 'video-' + Date.now(), type: 'agent', drama_market: novel.drama_market || 'overseas', style: novel.style });
  assert.equal(video.drama_market, 'domestic');
});
