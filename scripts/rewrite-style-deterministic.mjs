// 无 LLM 的确定性画风改写：只替换固定风格措辞，不调用模型。
// 用法: node scripts/rewrite-style-deterministic.mjs <projectId> [--regen] [--dry-run] [--types=character,scene,prop,voice]
// 说明:
//   - 直接把 cel-shaded / stylized 等固定句式替换成 photoreal 3D 句式，保留角色、剧情、构图细节。
//   - 同步更新 project.style 与 context.style；清掉 prompt_rewrite / voice_prompt_rewrite 缓存，避免生成时读回旧提示词。
//   - --regen 会清掉已有图/音色样本，让后续「资产图 / 音色」阶段按新提示词重做。
//   - --dry-run 只打印会改多少条，不写数据库。

import { Projects, Assets } from '../lib/core/index.js';
import { fallbackAssetPrompt } from '../lib/core/prompts.js';

const NEW_STYLE = 'Photorealistic 3D cinematic noir, Unreal Engine 5 real-time render, PBR materials, subsurface scattering, physically based lighting, 35mm anamorphic lens, shallow depth of field, fine film grain, cool blue-grey and amber practical lighting. No cel shading, no linework, no flat illustration, no cartoon proportions.';

const STYLE_SWAPS = [
  ['Stylized cinematic noir thriller character sheet, semi-realistic cel-shaded illustration with clean linework', 'Photorealistic 3D cinematic noir thriller character sheet, Unreal Engine 5 real-time render, PBR materials, subsurface scattering, physically based lighting'],
  ['Stylized cinematic noir thriller background plate, semi-realistic cel-shaded illustration with clean linework', 'Photorealistic 3D cinematic noir thriller background plate, Unreal Engine 5 real-time render, PBR materials, subsurface scattering, physically based lighting'],
  ['Stylized cinematic noir thriller prop sheet, semi-realistic cel-shaded illustration with clean linework', 'Photorealistic 3D cinematic noir thriller prop sheet, Unreal Engine 5 real-time render, PBR materials, subsurface scattering, physically based lighting'],
  ['Stylized cinematic noir thriller prop sheet, semi-realistic cel-shaded illustration', 'Photorealistic 3D cinematic noir thriller prop sheet, Unreal Engine 5 real-time render, PBR materials, subsurface scattering, physically based lighting'],
  ['semi-realistic stylized illustration with clean cel-shaded rendering and crisp linework', 'photorealistic 3D render with PBR materials, subsurface scattering and physically based lighting'],
  ['semi-realistic cel-shaded illustration with clean linework', 'Unreal Engine 5 real-time render, PBR materials, subsurface scattering, physically based lighting'],
  ['Consistent stylized cel-shaded illustration, clean linework, fluid limited motion', 'Consistent photorealistic 3D render, PBR materials, natural fluid motion'],
  ['semi-realistic cel-shaded illustration', 'photorealistic 3D render, physically based materials'],
  ['stylized cel-shaded illustration', 'photorealistic 3D render'],
  ['cel-shaded rendering', 'physically based rendering'],
  ['Stylized cinematic noir thriller', 'Photorealistic 3D cinematic noir thriller'],
  ['Stylized ', 'Photorealistic 3D '],
  ['cel-shaded', 'photorealistic 3D'],
  ['crisp linework', 'PBR surface detail'],
  ['clean linework', 'physically based materials'],
  ['flat illustration', 'photorealistic 3D render'],
  ['limited motion', 'natural fluid motion'],
];

const NEG_ADD = 'cel shading, linework, flat illustration, cartoon proportions, stylized comic, 2D illustration, plastic CGI';
const VOICE_NOTE = ', natural human voice, no robotic or synthetic timbre';

function swap(text) {
  let out = String(text || '');
  for (const [from, to] of STYLE_SWAPS) out = out.split(from).join(to);
  return out;
}

function withNegative(text) {
  const s = String(text || '');
  return s.toLowerCase().includes('cel shading') ? s : (s ? s + ', ' + NEG_ADD : NEG_ADD);
}

const [projectId, ...rest] = process.argv.slice(2);
if (!projectId) {
  console.error('用法: node scripts/rewrite-style-deterministic.mjs <projectId> [--regen] [--dry-run] [--types=character,scene,prop,voice]');
  process.exit(1);
}
const regen = rest.includes('--regen');
const dry = rest.includes('--dry-run');
const typeArg = rest.find((s) => s.startsWith('--types='));
const types = typeArg ? typeArg.slice('--types='.length).split(',').map((s) => s.trim()).filter(Boolean) : ['character', 'scene', 'prop', 'voice'];

const project = Projects.get(projectId);
if (!project) throw new Error('项目不存在：' + projectId);
const assets = Assets.list(projectId).filter((a) => types.includes(a.category));
let changed = 0;
let filled = 0;

for (const a of assets) {
  const patch = {};
  if (a.category === 'voice') {
    const vd = String(a.voice_desc || '');
    if (vd && !/natural human voice/i.test(vd)) {
      patch.voice_desc = vd + VOICE_NOTE;
      patch.voice_desc_used = '';
      changed++;
    } else if (!vd) {
      continue;
    }
  } else {
    const oldPrompt = String(a.prompt || '');
    if (!oldPrompt.trim()) {
      const fb = fallbackAssetPrompt({ type: a.category, name: a.name, description: a.description, style: NEW_STYLE });
      patch.prompt = fb.prompt;
      patch.negative_prompt = withNegative(fb.negative_prompt);
      filled++;
      changed++;
    } else {
      const next = swap(oldPrompt);
      if (next !== oldPrompt) {
        patch.prompt = next;
        patch.negative_prompt = withNegative(a.negative_prompt);
        changed++;
      }
    }
  }

  const params = { ...(a.params || {}) };
  delete params.prompt_rewrite;
  delete params.voice_prompt_rewrite;
  params.deterministic_style = 'photoreal-3d';
  patch.params = params;

  if (regen && a.category === 'voice') {
    patch.voice_ref = '';
    patch.audio_path = '';
    patch.status = 'pending';
    patch.error = '';
  } else if (regen) {
    patch.image_path = '';
    patch.prompt_used = '';
    patch.status = 'pending';
    patch.error = '';
  }

  if (!dry) Assets.update(a.id, patch);
}

if (!dry) {
  Projects.update(projectId, { style: NEW_STYLE });
  Projects.setContextKey(projectId, 'style', swap(project.context?.style || ''));
}

console.log((dry ? '[预览] ' : '') + '项目: ' + project.name + ' | 资产 ' + assets.length + ' | 改写 ' + changed + '（空提示词补齐 ' + filled + '）| 清图 ' + (regen ? '是' : '否'));
if (!dry) console.log('完成。运行「资产图 / 音色」阶段即可按新提示词重做；全程未调用 LLM。');
