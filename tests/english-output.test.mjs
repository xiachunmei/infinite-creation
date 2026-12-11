import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ENGLISH_OUTPUT_CONTRACT,
  WESTERN_AESTHETIC_CONTRACT,
  buildScriptMessages,
  buildChapterScriptMessages,
  buildAssetPromptMessages,
  fallbackAssetPrompt,
  buildStoryboardMessages,
  fallbackVideoPrompt,
  detectCombatProfile,
  COMBAT_ROUTING_CONTRACT,
  ASSET_REFERENCE_ROUTING_CONTRACT,
  CHARACTER_T2I_LAYOUT_CONSTRAINT,
  getNarrativeContract,
  getVisualAestheticContract,
  getCombatRoutingContract,
} from '../lib/core/prompts.js';
import { buildSystemPrompt } from '../lib/agent/agent-loop.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('shared English output contract covers every creative artifact', () => {
  for (const phrase of [
    'novel prose',
    'scripts',
    'character bibles',
    'storyboards',
    'image prompts',
    'video prompts',
    'TTS text/descriptions',
    'music lyrics',
    'translate and adapt its meaning into English',
    'replace source-language proper nouns with natural Western-English names',
  ]) {
    assert.ok(ENGLISH_OUTPUT_CONTRACT.includes(phrase), `missing contract phrase: ${phrase}`);
  }
  assert.ok(!ENGLISH_OUTPUT_CONTRACT.includes('romanize them consistently'), 'romanization rule must be removed');
});

test('direct LLM builders inject the English contract and English formats', () => {
  const script = buildScriptMessages({ idea: 'a story' });
  assert.match(script[0].content, /LANGUAGE: Write every creative value in English/);
  assert.match(script[0].content, /Work Title/);

  const chapter = buildChapterScriptMessages({ chapterTitle: 'Chapter 1', novel: 'Source text', mode: 'generate' });
  assert.match(chapter[0].content, /\[Scene N \| Time \| Location\]/);
  assert.match(chapter[0].content, /colloquial English/);

  const asset = buildAssetPromptMessages({ type: 'character', name: 'Ethan Reed', description: 'young detective' });
  assert.match(asset[0].content, /English prompts/);
  assert.match(asset[1].content, /entirely in English/);

  const storyboard = buildStoryboardMessages([{ shot: 1 }], 'comic-drama');
  assert.match(storyboard[0].content, /LANGUAGE: Write every creative value in English/);

  const fallback = fallbackAssetPrompt({ type: 'prop', name: 'Brass Key', description: 'old key' });
  assert.ok(!/[\u4e00-\u9fff]/.test(fallback.prompt));
  assert.ok(!/[\u4e00-\u9fff]/.test(fallback.negative_prompt));
});

test('core skill docs no longer contain Chinese-output rules', () => {
  const cases = [
    ['skills/novel-to-video/SKILL.md', ['中文场景头', '中文台词', '把中文台词逐句写进英文提示词']],
    ['skills/story-pipeline-cn/SKILL.md', ['中文优先', '提示词草稿默认中文']],
    ['skills/image-prompt-writing/SKILL.md', ['编写中英文提示词', '纯中文']],
    ['skills/tts-voice-design/SKILL.md', ['voice_description 中文', '20~30 字']],
    ['skills/webnovel-writing/SKILL.md', ['中文网文写作 Skill', '面向中文网文']],
    ['skills/h3-prompt-writing/SKILL.md', ['preserve dialogue, lyrics, and visible scene text in their original language', '保留对白、歌词']],
    ['lib/agent/agent-loop.js', ['完整中文剧本', '华语普通话/粤语/英语等']],
    ['lib/agent/tools.js', ['中文旁白约 4-5 字/秒']],
    ['lib/core/music-caption.js', ['保留原语言与原意']],
  ];
  for (const [file, banned] of cases) {
    const text = read(file);
    for (const phrase of banned) {
      assert.ok(!text.includes(phrase), `${file} still contains banned phrase: ${phrase}`);
    }
  }
});

test('English-output rules are explicitly present in key files', () => {
  assert.match(read('skills/novel-to-video/SKILL.md'), /All creative artifacts—script, bible, style, storyboard, dialogue, image prompts, video prompts, TTS text\/descriptions, and music lyrics—are written in English/);
  assert.match(read('skills/story-pipeline-cn/SKILL.md'), /every creative artifact/);
  assert.match(read('skills/h3-prompt-writing/SKILL.md'), /Dialogue, lyrics, and any visible scene text must also be English/);
  assert.match(read('skills/tts-voice-design/SKILL.md'), /voice_description` must be English/);
  assert.match(read('skills/webnovel-writing/SKILL.md'), /All fiction output is English/);
  assert.match(read('lib/core/music-caption.js'), /Translate\/rewrite the lyrics into English/);
});

test('combat routing: tier detection for realistic, werewolf, vampire, witch and mixed fights', () => {
  const plain = detectCombatProfile('Poppy walked into the kitchen and made tea.');
  assert.equal(plain.combat, false);
  assert.equal(plain.tier, null);

  const fist = detectCombatProfile('Two men trade punches in an alley.');
  assert.equal(fist.combat, true);
  assert.equal(fist.tier, 'R1');

  const wolf = detectCombatProfile('A werewolf lunges and rakes the hunter with its claws.');
  assert.equal(wolf.tier, 'R2');
  assert.deepEqual(wolf.creatures, ['werewolf']);

  const vampire = detectCombatProfile('The vampire seizes him with superhuman strength.');
  assert.equal(vampire.tier, 'R2');
  assert.deepEqual(vampire.creatures, ['vampire']);

  const witch = detectCombatProfile('The witch casts a spell and a hex burns through the ward.');
  assert.equal(witch.tier, 'R3');
  assert.deepEqual(witch.creatures, ['witch']);

  assert.equal(detectCombatProfile('The werewolf transforms in a burst of magic.').tier, 'R3');
});

test('combat routing: prompt builders carry tier rules only for combat shots', () => {
  const quiet = buildChapterScriptMessages({ chapterTitle: 'Tea', novel: 'Poppy poured a cup.' });
  assert.ok(!quiet[0].content.includes('COMBAT / VFX CONTRACT'));

  const fight = buildChapterScriptMessages({ chapterTitle: 'Ambush', novel: 'A werewolf attacks the hunter.' });
  assert.match(fight[0].content, /COMBAT \/ VFX CONTRACT/);
  assert.match(fight[0].content, /Detected tier: R2/);
  assert.match(fight[0].content, /creatures: werewolf/);

  const board = buildStoryboardMessages([{ shot: 1, sub_shots: '0-3s: the witch chants a spell' }], 'noir');
  assert.match(board[0].content, /COMBAT TIER \(hard\)/);
  assert.match(board[0].content, /Detected tier: R3/);

  const video = fallbackVideoPrompt({ subShots: '0-3s: claws rake the door', visual: 'a werewolf strikes' });
  assert.match(video, /Combat\/VFX shot \(hard\)/);
  assert.match(video, /Detected tier: R2/);

  assert.ok(!fallbackVideoPrompt({ visual: 'a quiet hall' }).includes('Combat/VFX shot (hard)'));
});

test('combat routing: system prompt activates the sd-* tier skills', () => {
  for (const phrase of ['sd-real-engine', 'sd-combat-engine', 'sd-xuanhuan-engine', 'Werewolf', 'Vampire', 'Witch', 'skill_reference']) {
    assert.ok(COMBAT_ROUTING_CONTRACT.includes(phrase), 'routing contract must mention ' + phrase);
  }
  const loop = read('lib/agent/agent-loop.js');
  assert.ok(loop.includes('COMBAT_ROUTING_CONTRACT'), 'agent system prompt must include the routing contract');
  const h3 = read('skills/h3-prompt-writing/SKILL.md');
  assert.match(h3, /Combat \/ VFX shots — load the tier skill first/);
});

test('character asset: turnaround geometry, A-pose and left/right anchors are enforced', () => {
  for (const phrase of ['true 90-degree side profile', 'back view never turns its head', 'same foot baseline', 'orthographic or weak-perspective camera', 'must NOT be mirrored', 'relaxed A-pose', 'three-quarter chest-up face close-up', 'visibly larger']) {
    assert.ok(CHARACTER_T2I_LAYOUT_CONSTRAINT.includes(phrase), 'layout constraint must include ' + phrase);
  }
  const fallback = fallbackAssetPrompt({ type: 'character', name: 'Poppy', description: 'a detective' });
  assert.match(fallback.prompt, /true 90-degree profile/);
  assert.match(fallback.prompt, /own body side/);
  assert.match(fallback.prompt, /relaxed A-pose/);
  assert.match(fallback.prompt, /three-quarter chest-up/);

  const built = buildAssetPromptMessages({ type: 'character', name: 'Poppy', description: 'a detective' });
  assert.match(built[1].content, /true 90-degree profile/);
  assert.match(built[1].content, /foot baseline/);
  assert.match(built[1].content, /relaxed A-pose/);
  assert.match(built[1].content, /visibly larger/);
});

test('character asset: fabric vocabulary and negative-prompt safety are present', () => {
  const guide = read('skills/image-prompt-writing/SKILL.md');
  for (const phrase of ['worsted wool, fine twill weave', 'selvedge denim, indigo rope-dyed', 'vegetable-tanned cowhide, natural grain']) {
    assert.ok(guide.includes(phrase), 'fabric vocabulary must include ' + phrase);
  }
  assert.match(guide, /do \*\*not\*\* put `multiple characters`/);
  assert.match(guide, /different identities, extra unrelated people/);
  assert.match(guide, /Do not add scars, tattoos, asymmetric styling/);
});

test('character asset: facial vocabulary, design intensity and non-human fields are present', () => {
  const guide = read('skills/image-prompt-writing/SKILL.md');
  for (const phrase of ['square jaw, strong gonial angle', 'aquiline nose, dorsal hump', 'nasolabial folds, parenthesis lines', 'receding hairline, M-shape, mature']) {
    assert.ok(guide.includes(phrase), 'facial vocabulary must include ' + phrase);
  }
  assert.ok(!guide.includes('phoenix eyes'), 'East-Asian eye-fold vocabulary must be excluded');
  assert.match(guide, /Design intensity is independent of visual style/);
  assert.match(guide, /Restrained:/);
  assert.match(guide, /Distinctive:/);
  assert.match(guide, /High-concept:/);
  assert.match(guide, /Pick 3–5 primary identity anchors/);
  assert.match(guide, /non-human, mechanical, or transformed creatures, skip human-only fields/);
  assert.match(guide, /Age reads from overall form and state/);
});

test('asset routing: reference files fire only on the matching asset type', () => {
  assert.match(ASSET_REFERENCE_ROUTING_CONTRACT, /skill_reference\("image-prompt-writing", "scene-anchor-library\.md"\)/);
  assert.match(ASSET_REFERENCE_ROUTING_CONTRACT, /If the location is already fixed, do not call it/);
  assert.match(ASSET_REFERENCE_ROUTING_CONTRACT, /skill_reference\("sd-combat-engine", "hand-gesture-anatomy-lock\.md"\)/);
  assert.match(ASSET_REFERENCE_ROUTING_CONTRACT, /Pick design intensity by role/);
  assert.match(ASSET_REFERENCE_ROUTING_CONTRACT, /Never claim a reference file was read unless/);
  const loop = read('lib/agent/agent-loop.js');
  assert.ok(loop.includes('ASSET_REFERENCE_ROUTING_CONTRACT'), 'agent system prompt must include asset reference routing');
});

test('scene assets: Western anchor library, palette table and empty-plate rules are present', () => {
  const library = read('skills/image-prompt-writing/references/scene-anchor-library.md');
  assert.ok(!/[\u4e00-\u9fff]/.test(library), 'scene anchor library must be English-only');
  for (const phrase of ['Western fantasy', 'Modern urban', 'Science fiction', 'Cosmic horror', 'Steampunk', 'Dawn', 'Midday', 'Dusk', 'Night', 'landmark', 'leading line']) {
    assert.ok(library.includes(phrase), 'anchor library must include ' + phrase);
  }
  assert.ok(!library.includes('东方玄幻'), 'East-Asian genre anchors must not be imported');

  const guide = read('skills/image-prompt-writing/SKILL.md');
  assert.match(guide, /references\/scene-anchor-library\.md/);
  assert.match(guide, /no characters in a background plate/);
  assert.match(guide, /adjacent scenes must differ in time-of-day, weather, or palette/);

  const fallback = fallbackAssetPrompt({ type: 'scene', name: 'Harbor', description: 'a foggy pier' });
  assert.match(fallback.prompt, /no characters in the plate/);
  assert.match(fallback.prompt, /one dominant landmark/);
  assert.match(fallback.negative_prompt, /people, characters, figures/);

  const built = buildAssetPromptMessages({ type: 'scene', name: 'Harbor', description: 'a foggy pier' });
  assert.match(built[1].content, /free of characters/);
  assert.match(built[1].content, /no silhouettes, no human shadows/);
});

test('combat routing: hand close-ups activate the Western anatomy lock', () => {
  assert.match(COMBAT_ROUTING_CONTRACT, /hand-gesture-anatomy-lock\.md/);
  assert.match(COMBAT_ROUTING_CONTRACT, /all five fingers/);
  const h3 = read('skills/h3-prompt-writing/SKILL.md');
  assert.match(h3, /hand-gesture-anatomy-lock\.md/);
  const combat = read('skills/sd-combat-engine/SKILL.md');
  assert.match(combat, /hand-gesture-anatomy-lock\.md/);

  const lock = read('skills/sd-combat-engine/references/hand-gesture-anatomy-lock.md');
  for (const phrase of ['five fingers anatomically correct', 'G1', 'G8', 'light filament', '85mm', 'shallow depth of field']) {
    assert.ok(lock.includes(phrase), 'anatomy lock must include ' + phrase);
  }
  assert.ok(!/[\u4e00-\u9fff]/.test(lock), 'imported anatomy rules must be fully English for the Western-only pipeline');
  for (const banned of ['结印', '掐诀', '仙侠', '国漫', '太极', '八卦']) {
    assert.ok(!lock.includes(banned), 'anatomy lock must not import culture-specific seal names');
  }
});

test('domestic mode: Chinese creative fields, English generator prompts, East Asian anchors', () => {
  assert.equal(getNarrativeContract('overseas'), ENGLISH_OUTPUT_CONTRACT);
  assert.match(getNarrativeContract('domestic'), /保留原文中的中文人名/);
  assert.match(getNarrativeContract('domestic'), /生成器提示词例外/);
  assert.ok(getVisualAestheticContract('overseas').startsWith(WESTERN_AESTHETIC_CONTRACT));
  assert.match(getVisualAestheticContract('domestic'), /东亚审美/);

  const script = buildScriptMessages({ idea: '林晚开店', market: 'domestic' })[0].content;
  assert.match(script, /中文漫剧/);
  assert.match(script, /用于文生图的中文外貌/);
  const asset = buildAssetPromptMessages({ type: 'scene', name: '巷口', description: '旧书店', market: 'domestic' })[0].content;
  assert.match(asset, /素材提示词与 negative_prompt 必须用英文书写/);
  assert.match(asset, /东亚审美/);
  assert.ok(!asset.includes('WESTERN-ONLY OUTPUT'));
  assert.match(fallbackVideoPrompt({ market: 'domestic' }), /East Asian \/ Chinese visual aesthetic/);
  assert.ok(!fallbackVideoPrompt({ market: 'domestic' }).includes('Western-only aesthetic'));
});

test('skill routing contract is additive to the overseas hard contracts', () => {
  const prompt = buildSystemPrompt({
    ctx: { project: { drama_market: 'overseas', style: '' }, cfg: { llm: { baseUrl: '', model: 'offline' } } },
  });
  assert.match(prompt, /SKILL ROUTING \(hard\)/);
  assert.ok(prompt.includes(getCombatRoutingContract('overseas')));
  assert.ok(prompt.includes(ASSET_REFERENCE_ROUTING_CONTRACT));
});

test('tool discovery is eager by default and no longer advertises ToolSearch', () => {
  const runtime = fs.readFileSync(path.join(ROOT, 'lib/agent/openclaude-agent.js'), 'utf8');
  const loop = fs.readFileSync(path.join(ROOT, 'lib/agent/agent-loop.js'), 'utf8');
  assert.match(runtime, /ENABLE_TOOL_SEARCH: cfg\.agent\?\.eagerTools === false \? 'true' : 'false'/);
  assert.ok(!loop.includes('plus ToolSearch for looking them up by name'));
});
