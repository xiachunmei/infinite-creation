import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ENGLISH_OUTPUT_CONTRACT,
  WESTERN_AESTHETIC_CONTRACT,
  WESTERN_FACE_WARDROBE_RULE,
  buildScriptMessages,
  buildChapterScriptMessages,
  buildAssetPromptMessages,
  buildStoryboardMessages,
  fallbackAssetPrompt,
  fallbackVideoPrompt,
  COMBAT_ROUTING_CONTRACT,
  getDramaMarket,
  getNarrativeContract,
  getVisualAestheticContract,
  getCombatRoutingContract,
  getAssetReferenceRoutingContract,
} from '../lib/core/prompts.js';
import { needsPipelinePromptExpansion } from '../lib/core/index.js';
import { STYLE_GROUPS, STYLE_PRESETS, STYLE_COMMON, STYLE_PHOTOREAL_3D, inferVoiceBaseline, defaultSkillPipeline } from '../lib/shared/index.js';
import { buildSystemPrompt, detectCombatCues } from '../lib/agent/agent-loop.js';
import { routeSkills } from '../lib/agent/skill-router.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const ALLOWED = new Set(['.md', '.json', '.py', '.js', '.jsx', '.mjs', '.txt', '.yaml', '.yml', '.html']);

function* skillFiles(dir = path.join(ROOT, 'skills')) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* skillFiles(full);
    else if (ALLOWED.has(path.extname(entry.name).toLowerCase())) yield full;
  }
}

test('Western aesthetic contract is strict and injected into all prompt builders', () => {
  for (const phrase of [
    'WESTERN-ONLY OUTPUT',
    'European-American facial structure',
    'Do not include Hanfu',
    'NEGATIVE GUIDANCE',
    'all character names, place names, pet names, and work titles must be natural Western-English names',
  ]) {
    assert.ok(WESTERN_AESTHETIC_CONTRACT.includes(phrase), `contract missing: ${phrase}`);
  }
  assert.ok(WESTERN_FACE_WARDROBE_RULE.includes('Western/European-American clothing'));

  const builders = [
    buildScriptMessages({ idea: 'a story' })[0].content,
    buildChapterScriptMessages({ chapterTitle: 'Chapter 1', novel: 'source', mode: 'generate' })[0].content,
    buildAssetPromptMessages({ type: 'character', name: 'Ethan', description: 'detective' })[0].content,
    buildStoryboardMessages([{ shot: 1 }], 'Western Cinematic')[0].content,
  ];
  for (const prompt of builders) {
    assert.ok(prompt.includes('WESTERN-ONLY OUTPUT'), 'builder must inject Western contract');
  }

  const asset = fallbackAssetPrompt({ type: 'character', name: 'Ethan', description: 'detective' });
  assert.match(asset.negative_prompt, /hanfu, qipao, cheongsam, tangzhuang, mamianqun, kimono, hanbok/);
  assert.match(fallbackVideoPrompt({ style: 'Western Cinematic' }), /Western-only aesthetic/);
});

test('all skill docs are free of Chinese / East-Asian hard rules', () => {
  const banned = [
    '真实中国人面部结构', '单眼皮', '汉服', '旗袍', '唐装', '马面裙', '黑发',
    '国漫', '仙侠', '武侠', '古风', '中式', '浮世绘', '皮影', '国内剧', '默认赛道',
    '中文输出', '提示词正文使用中文', '命名全中文', '[Chinese]', 'chinese-style',
    'Chinese comic style', '中国水墨',
  ];
  const hits = [];
  for (const file of skillFiles()) {
    let text;
    try { text = fs.readFileSync(file, 'utf8'); } catch { continue; }
    for (const phrase of banned) {
      if (text.includes(phrase)) hits.push(`${path.relative(ROOT, file)} :: ${phrase}`);
    }
  }
  assert.deepEqual(hits, [], `残留中式/中文硬规则:\n${hits.join('\n')}`);
});

test('prompt-bozo western-style reference replaced Chinese-style reference', () => {
  assert.ok(fs.existsSync(path.join(ROOT, 'skills/prompt-bozo/references/western-style.md')));
  assert.ok(!fs.existsSync(path.join(ROOT, 'skills/prompt-bozo/references/chinese-style.md')));
  const evals = JSON.parse(read('skills/prompt-bozo/evals/evals.json'));
  assert.ok(evals.evals.every((e) => !/[\u3400-\u9fff]/.test(JSON.stringify(e))), 'evals must be English');
  assert.ok(evals.evals.some((e) => e.name.includes('western-style')));
});

test('style presets are Western-market only', () => {
  const all = [...STYLE_PRESETS, ...STYLE_COMMON, ...STYLE_GROUPS.map((g) => g.label)].join('|');
  assert.match(all, /Western Cinematic/);
  assert.match(all, /American Comic/);
  assert.match(all, /European Period Drama/);
  const banned = ['国漫', '东方玄幻', '中式水墨', '浮世绘', '皮影', '韩漫', '日漫', '国产都市', '韩国冷淡', '上美动漫'];
  for (const phrase of banned) assert.ok(!all.includes(phrase), `style preset still present: ${phrase}`);
});

test('music families and voice inference are Western/English', () => {
  const music = read('lib/core/music-caption.js');
  assert.match(music, /western-pop-rock/);
  assert.match(music, /western-country-folk/);
  assert.ok(!music.includes('east-asian-modern'));
  assert.ok(!music.includes('east-asian-ballad-heritage'));

  assert.match(inferVoiceBaseline('Daniel Reed', 'young adult male detective'), /adult male/);
  assert.match(inferVoiceBaseline('Sophie Bennett', '16-year-old girl'), /young female/);
  assert.equal(inferVoiceBaseline('Streetlight', 'old lamp at the corner'), '');
});

test('screenplay validator accepts Western English script format', () => {
  const validator = read('skills/0715-scriptwriter/scripts/check_script.py');
  assert.match(validator, /Episode\\s\+\\d\{1,3\}/);
  assert.ok(validator.includes('\\[(INT|EXT)\\]'));
  assert.match(validator, /CHARACTER: \\"line\\"/);
  assert.ok(!validator.includes('TIME_TAGS = "日|夜'));
});

test('novel generation enforces Western-English character names', () => {
  const skill = read('skills/webnovel-writing/SKILL.md');
  assert.match(skill, /## Character naming/);
  assert.match(skill, /natural Western-English names/);
  assert.match(skill, /Never keep Chinese, Japanese, Korean, or other Asian names/);

  const agent = read('lib/agent/agent-loop.js');
  assert.match(agent, /WESTERN-ENGLISH NAMES IRON RULE/);

  const tools = read('lib/agent/tools.js');
  assert.match(tools, /Natural Western-English character name/);

  for (const phrase of ['Su Nian', 'Shen Zhiyi', 'Gu Qinghan', 'Lin Xiaoman', 'Xu Yan', 'Jiang Yue']) {
    assert.ok(!read('data/projects/749806b2-688f-4fc2-bc1d-fc1baa761fcf/novel/characters.json').includes(phrase));
  }
});

test('defaultSkillPipeline: 视觉节点默认加载 wf-cinematic-visual 且保留主技能顺序', () => {
  const nodes = defaultSkillPipeline().nodes;
  const expected = {
    character: ['image-prompt-writing', 'sd-asset-engine', 'wf-cinematic-visual'],
    prop: ['image-prompt-writing', 'sd-asset-engine', 'wf-cinematic-visual'],
    scene: ['image-prompt-writing', 'sd-asset-engine', 'era-consistency-optimizer', 'wf-cinematic-visual'],
    costume: ['image-prompt-writing', 'sd-asset-engine', 'wf-cinematic-visual'],
    age: ['image-prompt-writing', 'sd-asset-engine', 'wf-cinematic-visual'],
    video_prompt: ['h3-prompt-writing', 'video-cinematography', 'wf-cinematic-visual'],
  };
  for (const [id, skills] of Object.entries(expected)) {
    assert.deepEqual(nodes[id].skills, skills, id);
    assert.equal(nodes[id].fallback, true, id);
    assert.equal(nodes[id].skills[nodes[id].skills.length - 1], 'wf-cinematic-visual', id);
  }
  assert.deepEqual(nodes.pipeline.skills, ['novel-to-video', 'short-drama-director']);
  assert.ok(!nodes.storyboard.skills.includes('wf-cinematic-visual'));
  assert.ok(!nodes.script.skills.includes('wf-cinematic-visual'));
  assert.ok(!nodes.music.skills.includes('wf-cinematic-visual'));
});

test('combat auto-load: R2 cues inject sd-combat-engine body, quiet scenes do not', () => {
  assert.ok(detectCombatCues('vampire super-strength slammed him into the wall').length > 0);
  assert.ok(detectCombatCues('They fought with swords in the rain.').length > 0);
  assert.equal(detectCombatCues('They waited quietly in the diner.').length, 0);

  const prompt = (combatText) => buildSystemPrompt({
    ctx: {
      cfg: { llm: {} },
      project: { id: 'test', context: {}, style: '' },
      projectId: 'test',
      chapter: '',
      combatText,
    },
  });
  const combatPrompt = prompt('Aria used vampire super-strength in a physical fight.');
  assert.match(combatPrompt, /AUTO-LOADED R2 COMBAT SKILL/);
  assert.match(combatPrompt, /BEGIN sd-combat-engine SKILL\.md/);
  assert.ok(!prompt('They waited quietly in the diner.').includes('AUTO-LOADED R2 COMBAT SKILL'));
});

test('photoreal 3D preset and fast combat pacing are wired in', () => {
  assert.ok(STYLE_PRESETS.includes(STYLE_PHOTOREAL_3D));
  assert.ok(STYLE_COMMON.includes(STYLE_PHOTOREAL_3D));
  assert.match(COMBAT_ROUTING_CONTRACT, /0\.8–1\.5s/);
  assert.match(COMBAT_ROUTING_CONTRACT, /no 48\/60\/120fps slow-motion inserts/);

  const done = { category: 'character', image_path: 'a.png', status: 'done', prompt: 'a long existing prompt', params: { prompt_rewrite: { source_style: 'old style' } } };
  assert.equal(needsPipelinePromptExpansion(done, { style: 'new style' }), true);
  assert.equal(needsPipelinePromptExpansion(done, { style: 'old style' }), false);
});

test('market contracts: overseas keeps the strict Western defaults, domestic switches explicitly', () => {
  assert.equal(getDramaMarket({}), 'overseas');
  assert.equal(getDramaMarket({ drama_market: 'domestic' }), 'domestic');
  assert.equal(getNarrativeContract('overseas'), ENGLISH_OUTPUT_CONTRACT);
  assert.ok(getVisualAestheticContract('overseas').startsWith(WESTERN_AESTHETIC_CONTRACT));
  assert.equal(getCombatRoutingContract('overseas'), COMBAT_ROUTING_CONTRACT);
  assert.match(getCombatRoutingContract('domestic'), /Chinese supernatural selection/);
  assert.ok(!getCombatRoutingContract('domestic').includes('Western supernatural selection'));
  assert.match(getAssetReferenceRoutingContract('domestic'), /East Asian \/ Chinese-compatible location anchor/);
  assert.ok(!getAssetReferenceRoutingContract('domestic').includes('Western-compatible location anchor'));

  const done = { category: 'character', image_path: 'a.png', status: 'done', prompt: 'a long existing prompt', params: { prompt_rewrite: { source_style: 'old style', source_market: 'overseas' } } };
  assert.equal(needsPipelinePromptExpansion(done, { style: 'old style', drama_market: 'overseas' }), false);
  assert.equal(needsPipelinePromptExpansion(done, { style: 'old style', drama_market: 'domestic' }), true);
});

test('combat tier packs stay activatable through the routing index', async () => {
  const base = { projectId: 'tier-route', cfg: { llm: { baseUrl: '', model: 'offline' }, skillRouting: { rerank: false } }, project: { drama_market: 'overseas', style: '' } };
  const r2 = await routeSkills({ ctx: base, stage: 'storyboard', focusText: 'werewolf attacks with claws, fist fight' });
  const r3 = await routeSkills({ ctx: base, stage: 'video_prompt', focusText: 'spell array and talisman ultimate, xianxia cultivation' });
  assert.ok(r2.skills.some((s) => s.name === 'sd-combat-engine' || s.name === 'sd-real-engine'));
  assert.ok(r3.skills.some((s) => s.name === 'sd-xuanhuan-engine' || s.name === 'sd-combat-engine'));
});

test('storyboard speedup keeps quality gates intact', () => {
  const tools = fs.readFileSync(path.join(ROOT, 'lib/agent/tools.js'), 'utf8');
  assert.match(tools, /MAX_SPEAKERS_PER_SHOT/);
  assert.match(tools, /cannot be repaired by duration alone/);
  assert.match(tools, /autoFixed\.push/);
});
