// 给项目所有视频提示词注入明确的风格锚（视频阶段直接用 video_prompt 出图，不走 LLM）。
// 与 inject-style-into-assets.mjs 使用完全相同的锚文本，保证素材与视频风格一致。
// 用法: node scripts/inject-style-into-videos.mjs <projectId> <manhua|photo> [--apply]
//   - manhua: AI 漫剧风锚；photo: 照片级3D风锚。
//   - [STYLE ANCHOR v1] 标记保证幂等；会替换同标记旧块，并清掉两种旧风格锚文本避免冲突。
//   - 清 video_path / video_prompt_used / status=pending / error='' 触发重做。

import { Projects, Shots } from '../lib/core/index.js';

const ANCHORS = {
  manhua: 'STYLE ANCHOR: Trending Chinese AI-manhua motion-comic series aesthetic — refined stylized 3D animation render, delicate East Asian faces, clean sculpted features, gentle painted texture with real volume, unified low-saturation cinematic color grading, warm golden-hour light, dimensional and beautifully stylized, NOT flat 2D, NOT photorealistic live-action photography.',
  photo: 'STYLE ANCHOR: Photorealistic 3D cinematic render — high-end semi-realistic 3D CGI with refined East Asian faces, physically based PBR materials, subsurface scattering on skin, real woven fabric with natural folds, rich tactile textures, warm golden-hour diffused lighting, volumetric haze, cinematic depth of field, crisp sculpted forms, volumetric and physically grounded, NOT flat, NOT cel-shaded.',
};
const MARK = '[STYLE ANCHOR v1]';
// 清理旧的整段风格锚（复制项目时带着的），避免与新锚冲突。
const OLD_ANCHORS = [
  /Trending Chinese 3D AI-manhua motion-comic aesthetic for a sweet countryside romance[\s\S]*?not live-action photography/gi,
  /Trending Chinese AI-manhua motion-comic series aesthetic for a sweet countryside romance[\s\S]*?not photorealistic live-action photography/gi,
];

const [pid, kind, ...rest] = process.argv.slice(2);
const apply = rest.includes('--apply');
if (!pid || !ANCHORS[kind]) { console.error('用法: node scripts/inject-style-into-videos.mjs <projectId> <manhua|photo> [--apply]'); process.exit(1); }
const project = Projects.get(pid);
if (!project) throw new Error('项目不存在：' + pid);
const block = '\n\n' + MARK + '\n' + ANCHORS[kind];

let n = 0;
const patches = [];
for (const s of Shots.list(pid)) {
  let old = String(s.video_prompt || '');
  if (!old.trim()) continue;
  // 去掉旧锚块（含标记或整段旧风格锚）
  if (old.includes(MARK)) old = old.slice(0, old.indexOf(MARK)).replace(/\s+$/, '');
  for (const re of OLD_ANCHORS) old = old.replace(re, '').replace(/\s+$/, '');
  const next = old + block;
  if (next === String(s.video_prompt || '')) continue;
  n++;
  if (apply) patches.push([s.id, { video_prompt: next, video_path: '', video_prompt_used: '', status: 'pending', error: '' }]);
}
console.log(`${apply ? '已执行' : '[预览]'} 项目: ${project.name} | 风格: ${kind} | 视频提示词注入 ${n} 条`);
if (apply) {
  for (const [id, p] of patches) Shots.update(id, p);
  console.log('完成：视频提示词已按项目风格区分，旧视频已清待重做。');
} else console.log('预览未写库。');
