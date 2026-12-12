// 1080P/2K/4K 二采链路单测：模式路由、精确尺寸、规格完整性、工作流 JSON 清理。
// DB 测试必须在首次 import lib/core 前设置 IC_DATA_DIR（与 queue-scheduler.test.mjs 同口径）。
import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ic-upscale-'));
process.env.IC_DATA_DIR = tmp;
process.env.IC_CONFIG = path.join(tmp, 'config.json');

const { getR2vSpecForResolution, getDefaultSpecById, resolveHardwareConfig, buildWorkflow } = await import('../lib/core/index.js');
const {
  HW_UPSCALE_PRESETS, RUNNINGHUB_UPSCALE_WORKFLOWS, VIDEO_UPSCALE_TARGET_MP,
  videoUpscaleTargetSize, videoUpscaleLatentTargetSize, HW_PRESETS,
} = await import('../lib/shared/index.js');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WF = path.join(__dirname, '..', 'workflows');
const RH = path.join(WF, 'RunningHub');
const load = (dir, name) => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'));

const MODES = ['t2v', 'i2v', 'first_last', 'reference', 'digital_human'];
const KIND_FOR_MODE = { t2v: 'text', i2v: 'image', first_last: 'first_last', reference: 'reference', digital_human: 'digital_human' };
const IMAGES = { t2v: 0, i2v: 1, first_last: 2, reference: 2, digital_human: 1 };

test('精确目标尺寸：16:9 严格等于 1920×1080 / 2560×1440 / 3840×2160', () => {
  assert.deepEqual(videoUpscaleTargetSize('1080P', '16:9'), { width: 1920, height: 1080 });
  assert.deepEqual(videoUpscaleTargetSize('2K', '16:9'), { width: 2560, height: 1440 });
  assert.deepEqual(videoUpscaleTargetSize('4K', '16:9'), { width: 3840, height: 2160 });
  assert.equal(videoUpscaleTargetSize('720P', '16:9'), null, '≤768P 无二采尺寸');
});

test('latent 目标尺寸对齐到 32 网格：1080→1088，1920→1920', () => {
  assert.deepEqual(videoUpscaleLatentTargetSize('1080P', '16:9'), { width: 1920, height: 1088 });
  assert.deepEqual(videoUpscaleLatentTargetSize('2K', '16:9'), { width: 2560, height: 1440 });
  assert.deepEqual(videoUpscaleLatentTargetSize('4K', '16:9'), { width: 3840, height: 2176 }, '4K latent 高按 32 对齐到 2176');
  // 非 16:9 按面积守恒 + 32 对齐
  const vertical = videoUpscaleTargetSize('1080P', '9:16');
  assert.equal(vertical.width < vertical.height, true);
  assert.equal(vertical.width % 32, 0);
  assert.equal(vertical.height % 32, 0);
  assert.deepEqual(VIDEO_UPSCALE_TARGET_MP['1080P'] > 1.9 && VIDEO_UPSCALE_TARGET_MP['1080P'] < 2.1, true);
});

test('nvidia 1080P 按模式选择独立二采工作流，并返回精确尺寸', () => {
  const cfg = resolveHardwareConfig({ hardware: { mode: 'nvidia' }, comfyui: { provider: 'native' } });
  for (const mode of MODES) {
    const r = getR2vSpecForResolution(cfg, '1080P', KIND_FOR_MODE[mode], IMAGES[mode], '16:9');
    assert.equal(r.spec.id, HW_UPSCALE_PRESETS.nvidia[mode], mode + ' 应走自己的二采规格');
    assert.equal(r.spec.tier, 'upscale');
    assert.equal(r.upscale, true);
    assert.equal(r.resolution, '768P', '首遍基准必须是 768P');
    assert.equal(r.scale, null, '新二采不再用近似倍率');
    assert.deepEqual(r.latentSize, { width: 1920, height: 1088 });
    assert.deepEqual(r.targetSize, { width: 1920, height: 1080 });
  }
});

test('workflowsUpscale 显式配置优先于预设', () => {
  const cfg = resolveHardwareConfig({
    hardware: { mode: 'nvidia' },
    comfyui: { provider: 'native' },
    workflowsUpscale: { i2v: 'minimax_h3_reference_upscale' },
  });
  const r = getR2vSpecForResolution(cfg, '2K', 'image', 1, '16:9');
  assert.equal(r.spec.id, 'minimax_h3_reference_upscale');
  assert.deepEqual(r.targetSize, { width: 2560, height: 1440 });
});

test('云端 RunningHub 1080P 选择云端二采规格', () => {
  const cfg = resolveHardwareConfig({ hardware: { mode: 'nvidia' }, comfyui: { provider: 'runninghub' } });
  for (const mode of MODES) {
    const r = getR2vSpecForResolution(cfg, '1080P', KIND_FOR_MODE[mode], IMAGES[mode], '16:9');
    assert.equal(r.spec.id, RUNNINGHUB_UPSCALE_WORKFLOWS[mode], mode + ' 云端二采');
    assert.equal(r.spec.sourceFile.startsWith('RunningHub/'), true);
  }
});

test('AMD 1080P 不进入二采，回落普通 r2v', () => {
  const cfg = resolveHardwareConfig({ hardware: { mode: 'amd' }, comfyui: { provider: 'native' } });
  const r = getR2vSpecForResolution(cfg, '1080P', 'image', 1, '16:9');
  assert.equal(r.upscale, false);
  assert.equal(r.spec.tier, undefined);
  assert.equal(r.resolution, '1080P');
});

test('≤768P 误选二采工作流时回落到普通 r2v', () => {
  const cfg = resolveHardwareConfig({
    hardware: { mode: 'nvidia' }, comfyui: { provider: 'native' },
    workflows: { ...HW_PRESETS.nvidia, r2v: 'minimax_h3_r2v' },
  });
  // 模拟用户把 i2v 槽位错配成二采规格
  cfg.workflows.i2v = 'minimax_h3_i2v_upscale';
  const r = getR2vSpecForResolution(cfg, '720P', 'image', 1, '16:9');
  assert.equal(r.upscale, false);
  assert.equal(r.spec.id, 'minimax_h3_r2v', '应回落到普通 r2v');
});

test('10 份二采工作流：无示例 prompt / 无占位媒体名 / 超分 target dimensions + ImageScale 精修', () => {
  for (const mode of MODES) {
    for (const [dir, suffix] of [[WF, '.json'], [RH, '_rh_api.json']]) {
      const wf = load(dir, `minimax_h3_${mode}_upscale${suffix}`);
      const h3 = wf['256'];
      assert.equal(h3.inputs.prompt, '', mode + ' prompt 应清空');
      assert.equal(h3.inputs.resolution, '768P', mode + ' 首遍基准 768P');
      assert.equal(h3.inputs.width, 1344);
      assert.equal(h3.inputs.height, 768);
      const expectedMode = mode === 'reference' ? 'reference' : mode === 'digital_human' ? 'digital_human' : 'image';
      assert.equal(h3.inputs.mode, expectedMode, mode + ' H3 mode');
      if (mode === 'first_last') assert.equal(h3.inputs.keyframe_role, 'first');
      // 无示例人物 / 场景文件名残留
      for (const id of ['268', '269', '270', '271']) {
        const node = wf[id];
        if (!node) continue;
        const v = node.inputs.image || node.inputs.audio || '';
        assert.equal(/顾忻杳|马车|城门|角色参考音色|\d{32,}/.test(v), false, `${mode}.${id} 有占位文件名`);
      }
      const up = wf['210'];
      assert.equal(up.inputs.mode, 'target dimensions');
      assert.equal(up.inputs['mode.scale'], undefined, '不应残留倍率字段');
      assert.equal(up.inputs['mode.width'], 1920);
      assert.equal(up.inputs['mode.height'], 1088);
      const scale = wf['280'];
      assert.equal(scale.class_type, 'ImageScale');
      assert.equal(scale.inputs.width, 1920);
      assert.equal(scale.inputs.height, 1080);
      assert.equal(scale.inputs.image[0], '219', 'ImageScale 必须接在解码节点 219 之后');
      assert.equal(wf['272'].class_type, 'SaveVideo');
    }
  }
});

test('二采规格的 roles 覆盖 target/latent 尺寸，buildWorkflow 注入后节点字段正确', () => {
  const spec = getDefaultSpecById('minimax_h3_i2v_upscale');
  assert.equal(spec.tier, 'upscale');
  for (const role of ['latent_width', 'latent_height', 'final_width', 'final_height']) {
    assert.ok(spec.roles[role], '缺少角色 ' + role);
  }
  const built = buildWorkflow(spec, {
    positive_prompt: 'test', seconds: 5, resolution: '768P', aspect_ratio: '16:9',
    latent_width: 1920, latent_height: 1088, final_width: 1920, final_height: 1080,
    references: [{ type: 'image', filename: 'frame.png' }],
  });
  assert.equal(built['210'].inputs['mode.width'], 1920);
  assert.equal(built['210'].inputs['mode.height'], 1088);
  assert.equal(built['280'].inputs.width, 1920);
  assert.equal(built['280'].inputs.height, 1080);
  assert.equal(built['256'].inputs.media_1[0] && built[built['256'].inputs.media_1[0]].inputs.image, 'frame.png');
});

test('首尾帧二采：两张图按 media_1/media_2 顺序绑定，keyframe_role=first', () => {
  const spec = getDefaultSpecById('minimax_h3_first_last_upscale');
  const built = buildWorkflow(spec, {
    positive_prompt: 'test', seconds: 5, resolution: '768P', aspect_ratio: '16:9',
    latent_width: 1920, latent_height: 1088, final_width: 1920, final_height: 1080,
    references: [{ type: 'image', filename: 'first.png' }, { type: 'image', filename: 'last.png' }],
  });
  assert.equal(built['256'].inputs.keyframe_role, 'first');
  assert.equal(built['256'].inputs.media_1[0] && built[built['256'].inputs.media_1[0]].inputs.image, 'first.png');
  assert.equal(built['256'].inputs.media_2[0] && built[built['256'].inputs.media_2[0]].inputs.image, 'last.png');
});

test('数字人二采：mode 保持 digital_human，图+音频同时绑定', () => {
  const spec = getDefaultSpecById('minimax_h3_digital_human_upscale');
  assert.equal(spec.media.maxAudioVideo, 1);
  const built = buildWorkflow(spec, {
    positive_prompt: 'test', seconds: 5, resolution: '768P', aspect_ratio: '16:9',
    latent_width: 1920, latent_height: 1088, final_width: 1920, final_height: 1080,
    references: [{ type: 'image', filename: 'face.png' }, { type: 'audio', filename: 'drive.wav' }],
  });
  const h3 = built['256'];
  assert.equal(h3.inputs.mode, 'digital_human');
  assert.equal(h3.inputs.media_1 && built[h3.inputs.media_1[0]].inputs.image, 'face.png');
  assert.equal(h3.inputs.media_2 && built[h3.inputs.media_2[0]].inputs.audio, 'drive.wav');
});
