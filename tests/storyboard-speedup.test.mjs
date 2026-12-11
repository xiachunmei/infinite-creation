import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'ic-speedup-'));
process.env.IC_DATA_DIR = TMP;

const core = await import('../lib/core/index.js');
const { Projects, Chapters, Assets, Shots, SHOT_DIALOGUE_MAX_RATE } = core;
const { createToolRuntime, runTool, marketToolDefinitions, TOOL_DEFINITIONS } = await import('../lib/agent/tools.js');

test.after(() => { try { fs.rmSync(TMP, { recursive: true, force: true }); } catch {} });

function setup(name = '提速测试') {
  const p = Projects.create({ name });
  const chapter = Chapters.list(p.id)[0]?.title || '第1章';
  const ctx = createToolRuntime({ projectId: p.id, chapter });
  return { p, chapter, ctx };
}

test('set_storyboard：对白超长时只抬时长，不重写对白，并返回镜头 ID', async () => {
  const { p, chapter, ctx } = setup('自动修时长');
  const dialogue = '甲：' + '字'.repeat(Math.ceil(SHOT_DIALOGUE_MAX_RATE * 6) - 2);
  const out = await runTool(ctx, 'set_storyboard', {
    clear: true,
    shots: [{ chapter, idx: 1, visual: '画面一', dialogue, duration: 4 }],
  });
  assert.match(String(out), /镜头ID/);
  assert.match(String(out), /对白时长自动修复 1 镜/);
  const shot = Shots.list(p.id).find((s) => s.chapter === chapter && s.idx === 1);
  assert.ok(shot, '镜头应成功写入');
  assert.equal(shot.dialogue, dialogue, '对白内容不能被改动');
  assert.ok(shot.duration >= 6, 'duration 应抬到语速允许的最短秒数，实际 ' + shot.duration);
  assert.ok(String(out).includes('"id":"' + shot.id + '"'), '返回值应含可直接使用的 shot id');
});

test('set_storyboard：超过 10 秒仍不够时返回结构化修复清单', async () => {
  const { p, chapter, ctx } = setup('不可修时长');
  await assert.rejects(
    () => runTool(ctx, 'set_storyboard', {
      shots: [{ chapter, idx: 1, visual: '画面一', dialogue: '甲：' + '字'.repeat(100), duration: 10 }],
    }),
    /cannot be repaired by duration alone/
  );
  assert.equal(Shots.list(p.id).length, 0, '不可修复时不应写入半批分镜');
});

test('get_chapter_workspace：一次性返回章节、锚点、资产与分镜摘要', async () => {
  const { p, chapter, ctx } = setup('工作集');
  Projects.update(p.id, { context: { bible: '人物圣经锚点', style: '风格锚点', continuity: '连续性锚点' } });
  ctx.project = Projects.get(p.id);
  Chapters.update(Chapters.list(p.id)[0].id, { novel: '林晚推开旧书店的门。', script: '[场景1 | 夜 | 旧书店]\n林晚：你终于来了。' });
  Assets.create(p.id, { category: 'character', name: '林晚', description: '店主，短发，黑风衣', voice_desc: '成年女性，低沉' });
  await runTool(ctx, 'set_storyboard', { shots: [{ chapter, idx: 1, visual: '旧书店内', dialogue: '林晚：你终于来了。', duration: 6 }] });

  const out = await runTool(ctx, 'get_chapter_workspace', { chapter });
  const data = JSON.parse(typeof out === 'string' ? out : JSON.stringify(out));
  assert.equal(data.chapter.title, chapter);
  assert.match(data.chapter.novel.text, /旧书店/);
  assert.match(data.chapter.script.text, /你终于来了/);
  assert.equal(data.context.bible.text, '人物圣经锚点');
  assert.equal(data.context.style.text, '风格锚点');
  assert.equal(data.context.continuity.text, '连续性锚点');
  assert.ok(data.assets.some((a) => a.name === '林晚'));
  assert.ok(data.shots.some((s) => s.idx === 1 && s.visual.includes('旧书店')));
  assert.equal(data.project.drama_market, 'overseas');
});

test('工具 schema 向后兼容：单 stage 仍可用，stages 可批量', () => {
  const route = TOOL_DEFINITIONS.find((t) => t.function.name === 'route_skills');
  assert.ok(route);
  assert.ok(route.function.parameters.properties.stage);
  assert.ok(route.function.parameters.properties.stages);
  assert.ok(TOOL_DEFINITIONS.some((t) => t.function.name === 'get_chapter_workspace'));
  assert.equal(marketToolDefinitions('overseas'), TOOL_DEFINITIONS);
});
