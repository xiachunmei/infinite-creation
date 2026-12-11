import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'ic-style-anchor-'));
process.env.IC_DATA_DIR = TMP;

const core = await import('../lib/core/index.js');
const { Projects, Assets, Shots } = core;
const { extractAnchorFromStyle, styleAnchorPhrases, ensureStyleAnchor } = await import('../lib/core/prompts.js');
const { createToolRuntime, runTool } = await import('../lib/agent/tools.js');

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SCRIPT = path.join(ROOT, 'scripts', 'backfill-style-anchor.mjs');
const STYLE = 'Chinese ancient rural historical comedy, warm earthy color palette, Studio Ghibli background style with Chinese ink wash texture, soft diffused sunlight, subtle depth of field.';
const STYLE_WITH_CN = 'Chinese ancient rural historical comedy, warm earthy color palette, Studio Ghibli background style with Chinese ink wash texture (体积光), rich material textures (丰富材质纹理: wood grain, rough cotton), subtle depth of field.';

test.after(() => { try { fs.rmSync(TMP, { recursive: true, force: true }); } catch {} });

function mkProject(name = '风格锚项目') {
  return Projects.create({ name, style: STYLE });
}

test('extractAnchorFromStyle：去掉中文括注、压空格，保留纯英文锚', () => {
  const out = extractAnchorFromStyle(STYLE_WITH_CN);
  assert.ok(!/[\u4e00-\u9fff]/.test(out), '不应残留中文');
  assert.match(out, /Studio Ghibli background style with Chinese ink wash texture/);
  assert.match(out, /rich material textures \(wood grain, rough cotton\)/);
});

test('styleAnchorPhrases：核心锚点词组含完整段与短标记', () => {
  const phrases = styleAnchorPhrases(STYLE);
  assert.ok(phrases.some((p) => /Studio Ghibli background style/.test(p)), '应含完整切片');
  assert.ok(phrases.includes('studio ghibli'), '应含核心短标记');
  assert.ok(phrases.includes('chinese ancient'), '应含核心短标记');
});

test('ensureStyleAnchor：缺锚追加、等价写法不重复、空值不动', () => {
  const bare = '__MINIMAX_H3_REF_1__ is a man in a room, close-up.';
  const withAnchor = ensureStyleAnchor(bare, STYLE);
  assert.match(withAnchor, /Visual style: /);
  assert.ok(withAnchor.includes('Studio Ghibli'));

  const equivalent = 'Stylized anime illustration with warm earthy palette, Studio Ghibli-inspired rendering, ink wash texture.';
  assert.equal(ensureStyleAnchor(equivalent, STYLE), equivalent, '等价风格写法应视为已有锚');
  assert.equal(ensureStyleAnchor('', STYLE), '', '空提示词不注入');
  assert.equal(ensureStyleAnchor(bare, ''), bare, '无风格时原样返回');
  assert.equal(ensureStyleAnchor(bare, STYLE), ensureStyleAnchor(bare, STYLE), '幂等');
  assert.equal(ensureStyleAnchor(ensureStyleAnchor(bare, STYLE), STYLE), ensureStyleAnchor(bare, STYLE), '二次调用不重复');
});

test('update_shot：不再强制注入风格锚，且保留 used 触发待重生成', async () => {
  const p = mkProject('分镜不注入');
  const ctx = createToolRuntime({ projectId: p.id, chapter: '第1章' });
  await runTool(ctx, 'set_storyboard', { shots: [{ idx: 1, visual: '画面' }] });
  const s = Shots.list(p.id)[0];
  await runTool(ctx, 'update_shot', { shot_id: s.id, video_prompt: '__MINIMAX_H3_REF_1__ is a man, close-up.' });
  const after = Shots.get(s.id);
  assert.ok(!after.video_prompt.includes('Visual style:'), '不应在线追加项目风格锚');
  assert.notEqual(after.video_prompt, after.video_prompt_used, 'prompt 变更应保留 used 以触发待重生成');
  Projects.remove(p.id);
});

test('update_asset：不再强制注入风格锚，用户手写 prompt_locked 仍不被覆盖', async () => {
  const p = mkProject('资产不注入');
  const ctx = createToolRuntime({ projectId: p.id });
  const normal = Assets.create(p.id, { category: 'prop', name: '木盆', description: '木盆', prompt: 'A wooden basin on white background.' });
  const locked = Assets.create(p.id, { category: 'prop', name: '手写', description: '手写道具', prompt: 'User hand-written prompt.', prompt_locked: 1 });

  await runTool(ctx, 'update_asset', { id: normal.id, prompt: 'A wooden basin, soft light.' });
  assert.equal(Assets.get(normal.id).prompt, 'A wooden basin, soft light.', '不应在线追加项目风格锚');

  await runTool(ctx, 'update_asset', { id: locked.id, prompt: 'Trying to overwrite.' });
  assert.equal(Assets.get(locked.id).prompt, 'User hand-written prompt.', '用户手写提示词不应被注入或覆盖');
  Projects.remove(p.id);
});

test('update_asset：已有等价风格的提示词不重复追加整段锚', async () => {
  const p = mkProject('等价不重复');
  const ctx = createToolRuntime({ projectId: p.id });
  const a = Assets.create(p.id, { category: 'character', name: '候选人', description: '角色', prompt: 'Stylized anime illustration with warm earthy palette, Studio Ghibli-inspired rendering.' });
  await runTool(ctx, 'update_asset', { id: a.id, prompt: 'Stylized anime illustration with warm earthy palette, Studio Ghibli-inspired rendering.' });
  assert.ok(!/Visual style:/.test(Assets.get(a.id).prompt), '等价风格写法不应被追加完整锚');
  Projects.remove(p.id);
});

test('backfill 脚本：dry-run 不写库，apply 补齐并保留 used', () => {
  const p = mkProject('脚本修复');
  const shot = Shots.create(p.id, { chapter: '第1章', visual: '画面', video_prompt: '__MINIMAX_H3_REF_1__ is a man, close-up.' });
  const asset = Assets.create(p.id, { category: 'prop', name: '铁锅', description: '铁锅', prompt: 'An iron wok on white background.' });
  const locked = Assets.create(p.id, { category: 'prop', name: '手写', description: '手写', prompt: 'Hand written.', prompt_locked: 1 });
  fs.mkdirSync(path.join(core.projectDir(p.id), 'context'), { recursive: true });
  fs.writeFileSync(path.join(core.projectDir(p.id), 'context', 'style.md'), '# 风格\n' + STYLE, 'utf8');

  const dry = spawnSync(process.execPath, [SCRIPT, p.id], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, IC_DATA_DIR: TMP } });
  assert.equal(dry.status, 0, dry.stderr);
  assert.match(dry.stdout, /分镜提示词补齐 1 条/);
  assert.match(dry.stdout, /资产提示词补齐 1 条/);
  assert.ok(!/Visual style:/.test(Shots.get(shot.id).video_prompt), 'dry-run 不应写分镜');
  assert.ok(!/Visual style:/.test(Assets.get(asset.id).prompt), 'dry-run 不应写资产');

  const apply = spawnSync(process.execPath, [SCRIPT, p.id, '--apply'], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, IC_DATA_DIR: TMP } });
  assert.equal(apply.status, 0, apply.stderr);
  assert.match(Shots.get(shot.id).video_prompt, /Visual style: /);
  assert.match(Assets.get(asset.id).prompt, /Visual style: /);
  assert.equal(Assets.get(locked.id).prompt, 'Hand written.', '锁定资产应跳过');
  assert.notEqual(Shots.get(shot.id).video_prompt, Shots.get(shot.id).video_prompt_used, 'used 应保留以触发重生成');

  const again = spawnSync(process.execPath, [SCRIPT, p.id], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, IC_DATA_DIR: TMP } });
  assert.match(again.stdout, /分镜提示词补齐 0 条/);
  assert.match(again.stdout, /资产提示词补齐 0 条/);
  Projects.remove(p.id);
});
