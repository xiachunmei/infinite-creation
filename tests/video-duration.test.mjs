import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { targetDuration, dialogueUnits, findIntervals, scaleIntervals } from '../scripts/fix-video-duration.mjs';
import { extractVoiceRefs, voicePhrase, transformPrompt } from '../scripts/fix-dialogue-voice-binding.mjs';
import { parseHeader, nameCandidates, transformPrompt as bindEntities } from '../scripts/fix-entity-ref-binding.mjs';
import { transformTimeline } from '../scripts/fix-video-prompt-timeline.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('agent storyboard rule enforces natural-speed duration and forbids padding', () => {
  const text = read('lib/agent/agent-loop.js');
  assert.match(text, /NATURAL-SPEED DURATION/);
  assert.match(text, /SHORTEST time the visible content honestly needs/);
  assert.match(text, /NEVER pad a small action to 7–10s/i);
  assert.doesNotMatch(text, /duration ≈ dialogue word count ÷ 2\.5 \+ 1–3s/);
  assert.doesNotMatch(text, /speakable inside a 4–10s shot/);
});

test('shared storyboard prompts no longer suggest 7-12s timelines or 4-10s quotas', () => {
  const text = read('lib/core/prompts.js');
  assert.doesNotMatch(text, /0-3s, 3-7s, 7-12s/);
  assert.doesNotMatch(text, /avoid fragment cuts shorter than 2s/);
  assert.match(text, /SHORTEST duration that honestly fits/);
  assert.match(text, /never pad a small action to fill 7–10s/);
});

test('h3 prompt-writing skill treats 4-10s as boundary, not target', () => {
  const skill = read('skills/h3-prompt-writing/SKILL.md');
  assert.match(skill, /Duration and timeline \(anti-slow-motion hard rule\)/);
  assert.match(skill, /SHORTEST duration that honestly fits/);
  assert.match(skill, /never pad a small action to reach 7–10s/);
  assert.match(skill, /only the allowed boundary, NEVER a target/);
  const adapter = read('skills/h3-prompt-writing/references/comfyui-node-adapter.md');
  assert.doesNotMatch(adapter, /5–15 seconds/);
});

test('novel-to-video and webnovel rules mirroring the old 4-10s quota were tightened', () => {
  const ntv = read('skills/novel-to-video/SKILL.md');
  assert.doesNotMatch(ntv, /2–15s, max 15s/);
  assert.match(ntv, /SHORTEST duration that honestly fits/);
  const wn = read('skills/webnovel-writing/SKILL.md');
  assert.doesNotMatch(wn, /speakable inside a 4–10s shot/);
});

test('story generator and story-pipeline references no longer pad to a duration quota', () => {
  const gen = read('skills/h3-prompt-writing/scripts/gen_storyboard_llm.py');
  assert.doesNotMatch(gen, /duration: number, 3 to/);
  assert.doesNotMatch(gen, /total roughly/);
  assert.match(gen, /shortest time the visible actions honestly need/);
  const s2s = read('skills/story-pipeline-cn/references/script-to-storyboard.md');
  assert.doesNotMatch(s2s, /long takes \(4–10s/);
  assert.doesNotMatch(s2s, /Is duration 5–15s/);
  const ds = read('skills/story-pipeline-cn/references/direct-storyboard.md');
  assert.doesNotMatch(ds, /÷ 2\.5 \+ 1–3s/);
  assert.doesNotMatch(ds, /clamped to 2–15s/);
});

test('long-take and slow-motion inducements were removed from director/camera skills', () => {
  const sdd = read('skills/short-drama-director/SKILL.md');
  assert.doesNotMatch(sdd, /默认 25~30s 吃满上限/);
  assert.doesNotMatch(sdd, /段数越少、段缝越少/);
  assert.doesNotMatch(sdd, /金句\/高潮镜长镜留白/);
  const ma = read('skills/short-drama-director/references/model-adapters.md');
  assert.doesNotMatch(ma, /不拆成 16~20s 的碎段/);
  const shotEcon = read('skills/sd-storyboard-engine/references/shot-economy-and-acting.md');
  assert.doesNotMatch(shotEcon, /运镜极缓但不断/);
  assert.doesNotMatch(shotEcon, /且必须保留/);
  const combat = read('skills/sd-combat-engine/references/combat-construction.md');
  assert.doesNotMatch(combat, /长镜8-10秒\/镜/);
  assert.doesNotMatch(combat, /单场≥2镜/);
  const xl = read('skills/sd-xuanhuan-engine/references/core-combat-laws.md');
  assert.doesNotMatch(xl, /反杀必须留足 4~5 秒/);
  const s2s = read('skills/script-to-storyboard/SKILL.md');
  assert.doesNotMatch(s2s, /单镜头默认 3-8 秒/);
  assert.doesNotMatch(s2s, /氛围用长镜/);
  const cam = read('skills/sd-storyboard-engine/references/short-drama-camera-system.md');
  assert.doesNotMatch(cam, /极缓慢横移/);
});

test('skill routing index has no stale 5-15s / 4-10s duration summaries', () => {
  const idx = read('lib/agent/generated/skill-routing-index.json');
  assert.doesNotMatch(idx, /5–15 seconds/);
  assert.doesNotMatch(idx, /long takes \(4–10s/);
});

test('generation rules require speaker voice lock before every spoken line', () => {
  const loop = read('lib/agent/agent-loop.js');
  assert.match(loop, /DIALOGUE VOICE LOCK/);
  assert.match(loop, /in <Speaker>'s voice from __MINIMAX_H3_REF_N__/);
  const skill = read('skills/h3-prompt-writing/SKILL.md');
  assert.match(skill, /Dialogue voice lock/);
  assert.match(skill, /Timbre adjectives alone/);
  const adapter = read('skills/h3-prompt-writing/references/comfyui-node-adapter.md');
  assert.match(adapter, /Voice lock \(hard\)/);
  const base = read('skills/h3-prompt-writing/references/base-en.txt');
  assert.match(base, /Voice lock is mandatory on every vocal event/);
  const prompts = read('lib/core/prompts.js');
  assert.match(prompts, /DIALOGUE VOICE LOCK \(hard\)/);
  const h3a = read('skills/short-drama-director/references/h3-adapter.md');
  assert.match(h3a, /音色锁死（硬）/);
});

test('dialogue voice binding parses all REF declaration forms and is idempotent', () => {
  const p = '__MINIMAX_H3_REF_1__ is Lin Shiyin, __MINIMAX_H3_REF_2__ is the voice of Lin Shiyin, __MINIMAX_H3_REF_3__ is Li Daya\'s voice. She says: 「来了。」';
  const vm = extractVoiceRefs(p);
  assert.equal(vm.get('linshiyin'), 2);
  assert.equal(vm.get('lidaya'), 3);
  assert.match(voicePhrase('林诗音', 5), /__MINIMAX_H3_REF_5__/);
  const dlg = '林诗音: 来了。';
  const first = transformPrompt('Lin Shiyin turns and answers: 「来了。」', dlg);
  assert.equal(first.edits.length, 1);
  assert.match(first.out, /in 林诗音's voice/);
  const second = transformPrompt(first.out, dlg);
  assert.equal(second.edits.length, 0, 're-running transform must be a no-op');
});

test('generation rules require REF slot order to match the visible main subject', () => {
  const loop = read('lib/agent/agent-loop.js');
  assert.match(loop, /REF SLOT ORDER — HARD/);
  assert.match(loop, /main visible subject must be the first character image/);
  const prompts = read('lib/core/prompts.js');
  assert.match(prompts, /REF SLOT ORDER \(hard\)/);
  assert.match(prompts, /character_ids → scene_ids → prop_ids order must exactly match/);
  const tools = read('lib/agent/tools.js');
  assert.match(tools, /REF SLOT ORDER \(hard\)/);
  const skill = read('skills/h3-prompt-writing/SKILL.md');
  assert.match(skill, /must match that header numbering exactly/);
  const adapter = read('skills/h3-prompt-writing/references/comfyui-node-adapter.md');
  assert.match(adapter, /order must match the header numbering/);
  const base = read('skills/h3-prompt-writing/references/base-en.txt');
  assert.match(base, /stored `character_ids`/);
  const h3a = read('skills/short-drama-director/references/h3-adapter.md');
  assert.match(h3a, /REF 槽位顺序（硬）/);
  const ntv = read('skills/novel-to-video/SKILL.md');
  assert.match(ntv, /main visible subject must be the first character/);
});

test('generation rules require entity REF binding at first mention', () => {
  const loop = read('lib/agent/agent-loop.js');
  assert.match(loop, /ENTITY REF BINDING/);
  assert.match(loop, /matching __MINIMAX_H3_REF_N__/);
  const skill = read('skills/h3-prompt-writing/SKILL.md');
  assert.match(skill, /Entity reference binding/);
  assert.match(skill, /unbound character\/scene/);
  const adapter = read('skills/h3-prompt-writing/references/comfyui-node-adapter.md');
  assert.match(adapter, /Entity binding \(hard\)/);
  const base = read('skills/h3-prompt-writing/references/base-en.txt');
  assert.match(base, /Reference binding is mandatory for every referenced image entity/);
  const prompts = read('lib/core/prompts.js');
  assert.match(prompts, /ENTITY REF BINDING/);
  const h3a = read('skills/short-drama-director/references/h3-adapter.md');
  assert.match(h3a, /实体 REF 绑定（硬）/);
});

test('generation rules keep offscreen speakers as voice assets, not character images', () => {
  const loop = read('lib/agent/agent-loop.js');
  assert.match(loop, /OFFSCREEN SPEAKER MEDIA — HARD/);
  assert.match(loop, /must NOT be put in set_storyboard\.characters/);
  const prompts = read('lib/core/prompts.js');
  assert.match(prompts, /OFFSCREEN SPEAKER MEDIA \(hard\)/);
  assert.match(prompts, /goes in the audios array by voice-asset name/);
  const tools = read('lib/agent/tools.js');
  assert.match(tools, /OFFSCREEN SPEAKER MEDIA \(hard\)/);
  const skill = read('skills/h3-prompt-writing/SKILL.md');
  assert.match(skill, /Visible-only image references/);
  assert.match(skill, /offscreen speakers use voice assets/);
  const adapter = read('skills/h3-prompt-writing/references/comfyui-node-adapter.md');
  assert.match(adapter, /Offscreen \/ through-wall speakers are voice assets only/);
  const base = read('skills/h3-prompt-writing/references/base-en.txt');
  assert.match(base, /Visible-only image references are mandatory/);
  const h3a = read('skills/short-drama-director/references/h3-adapter.md');
  assert.match(h3a, /画外说话人素材（硬）/);
  const ntv = read('skills/novel-to-video/SKILL.md');
  assert.match(ntv, /Offscreen speaker media gate/);
});

test('entity REF binding parses headers, binds first mentions, and is idempotent', () => {
  const p = '__MINIMAX_H3_REF_1__ is 李大丫. __MINIMAX_H3_REF_2__ is 林诗音. __MINIMAX_H3_REF_3__ is the firewood bundle. __MINIMAX_H3_REF_4__ is 李大丫\'s voice. 李大丫 stands screen-left; 林诗音 waits; a firewood bundle rests nearby.';
  const { entities } = parseHeader(p);
  assert.equal(entities.length, 3, 'voice declarations must be excluded');
  assert.deepEqual(nameCandidates('林诗音'), ['林诗音', '诗音']);
  const first = bindEntities(p);
  assert.equal(first.edits.length, 3);
  assert.match(first.out, /李大丫 \(matching __MINIMAX_H3_REF_1__\)/);
  assert.match(first.out, /林诗音 \(matching __MINIMAX_H3_REF_2__\)/);
  assert.match(first.out, /firewood bundle from __MINIMAX_H3_REF_3__/);
  const second = bindEntities(first.out);
  assert.equal(second.edits.length, 0, 're-running bind must be a no-op');
});

test('entity REF binding preserves backtick offsets and honorific names', () => {
  const p = '`__MINIMAX_H3_REF_1__` is Mrs. Edith Abbett. `__MINIMAX_H3_REF_2__` is the hall. Mrs. Edith Abbett stands in the hall.';
  const { entities } = parseHeader(p);
  assert.equal(entities[0].desc, 'Mrs. Edith Abbett');
  const first = bindEntities(p);
  assert.match(first.out, /Mrs\. Edith Abbett \(matching __MINIMAX_H3_REF_1__\)/);
  assert.doesNotMatch(first.out, /__MINIMAX_H3_REF_1__.*'s voice/);
  assert.equal(bindEntities(first.out).edits.length, 0);
});

test('generation rules require prompt timeline markers to match shot duration', () => {
  const loop = read('lib/agent/agent-loop.js');
  assert.match(loop, /VIDEO PROMPT TIMELINE — HARD/);
  assert.match(loop, /seconds = duration/);
  const skill = read('skills/h3-prompt-writing/SKILL.md');
  assert.match(skill, /must end exactly at the shot's `duration`/);
  const adapter = read('skills/h3-prompt-writing/references/comfyui-node-adapter.md');
  assert.match(adapter, /stale longer markers conflict with the real output length/);
  const tools = read('lib/agent/tools.js');
  assert.match(tools, /TIMELINE \(hard\): keep every time marker/);
});

test('video prompt timeline is rescaled to duration and is idempotent', () => {
  const p = '0-5s: a. 5-10s: b. Narration: "hi."';
  const first = transformTimeline(p, 3);
  assert.equal(first.edits.length, 1);
  assert.match(first.out, /0-1\.5s/);
  assert.match(first.out, /1\.5-3s/);
  assert.deepEqual(findIntervals(first.out).map((x) => x.end), [1.5, 3]);
  assert.equal(transformTimeline(first.out, 3).edits.length, 0, 're-scaling must be a no-op');
});

test('dialogueUnits counts CJK chars and English words', () => {
  assert.equal(dialogueUnits('来了来了。'), 4);
  assert.equal(dialogueUnits('Hello, world!'), 2);
  assert.equal(dialogueUnits('林诗音: 来了'), 5);
});

test('targetDuration respects dialogue-rate floor and caps at 6s', () => {
  // 长对白 → 语速下限抬高到 5s
  assert.equal(targetDuration({ duration: 10, dialogue: '轻点，别摔了老爷的砚台。诗音，水瓢呢？借邻居使使，咱家还没归置齐。', narration: '', sub_shots: '0-3s: a. 3-6s: b. 6-10s: c.' }), 5);
  // 无对白、3 个区间 → 4.5s
  assert.equal(targetDuration({ duration: 10, dialogue: '', narration: '', sub_shots: '0-3s: a. 3-6s: b. 6-10s: c.' }), 4.5);
  // 短对白也不低于 2s，且不超过旧时长
  assert.equal(targetDuration({ duration: 3, dialogue: '来了。', narration: '', sub_shots: '0-1s: a. 1-3s: b.' }), 3);
});

test('scaleIntervals scales integer and decimal timelines proportionally', () => {
  const ss = '0-3s: a.\n3-6s: b.\n6-10s: c.';
  const scaled = scaleIntervals(ss, 10, 5);
  assert.match(scaled, /0-1\.5s/);
  assert.match(scaled, /1\.5-3s/);
  assert.match(scaled, /3-5s/);
  assert.equal(findIntervals(scaled).length, 3);
  assert.equal(findIntervals(scaled).at(-1).end, 5);
});

test('scaleIntervals preserves unit and is a no-op when duration unchanged', () => {
  const ss = '0-2.5秒: a. 2.5-5秒: b.';
  assert.equal(scaleIntervals(ss, 5, 5), ss);
  const scaled = scaleIntervals(ss, 5, 4);
  assert.match(scaled, /0-2秒/);
  assert.match(scaled, /2-4秒/);
});
