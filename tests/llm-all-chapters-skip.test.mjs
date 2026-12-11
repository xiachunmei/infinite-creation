import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'ic-llm-skip-'));
process.env.IC_DATA_DIR = TMP;

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { Projects, Chapters, Shots } = await import('../lib/core/index.js');
const { pendingByStage } = await import('../lib/agent/stages.js');

test.after(() => { try { fs.rmSync(TMP, { recursive: true, force: true }); } catch {} });

test('pendingByStage: 分镜齐全且视频提示词已写时该章 LLM 待办为 0', () => {
  const p = Projects.create({ name: '全章节跳过' });
  const ch1 = Chapters.list(p.id)[0].title;
  const ch2 = Chapters.create(p.id, { title: '第2章', novel: '第二章原文' }).title;
  Shots.create(p.id, { chapter: ch1, idx: 1, visual: '画面', video_prompt: 'a complete video prompt', status: 'pending' });

  assert.equal(pendingByStage(p.id, ch1).llm.todo, 0, '已有分镜+提示词的章节不应再欠 LLM 工作');
  assert.ok(pendingByStage(p.id, ch2).llm.todo > 0, '没有分镜的章节仍需 LLM');
});

test('全章节 LLM 入口按章跳过，但指定单章时不跳过', () => {
  const source = fs.readFileSync(path.join(ROOT, 'lib/agent/stages.js'), 'utf8');
  assert.match(source, /if \(!chapter && pendingByStage\(projectId, t\)\.llm\.todo === 0\)/);
  assert.match(source, /已跳过（分镜与提示词齐全）/);
  assert.match(source, /指定单章时不跳过/);
});

test('前端仅全章节范围显示跳过说明', () => {
  const source = fs.readFileSync(path.join(ROOT, 'app/studio/pages/WorkflowPage.jsx'), 'utf8');
  assert.match(source, /meta\.id === 'llm' && scope === ''/);
  assert.match(source, /已有分镜且视频提示词齐全的章节会自动跳过/);
});
