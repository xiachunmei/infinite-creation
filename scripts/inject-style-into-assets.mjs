// 给项目所有素材提示词注入明确的风格锚（资产图阶段直接用 prompt 出图，不走 LLM，
// 所以必须把 project.style 明确写进 prompt，否则两套项目出图一样）。
// 用法: node scripts/inject-style-into-assets.mjs <projectId> <manhua|photo> [--apply]
//   - manhua: AI 漫剧风锚；photo: 照片级3D风锚。
//   - [STYLE ANCHOR v1] 标记保证幂等；会替换掉同标记下的旧锚。
//   - 清 image_path / status=pending / prompt_used='' 触发重做。

import { Projects, Assets } from '../lib/core/index.js';

const ANCHORS = {
  manhua: 'STYLE ANCHOR: Trending Chinese AI-manhua motion-comic series aesthetic — refined stylized 3D animation render, delicate East Asian faces, clean sculpted features, gentle painted texture with real volume, unified low-saturation cinematic color grading, warm golden-hour light, dimensional and beautifully stylized, NOT flat 2D, NOT photorealistic live-action photography.',
  photo: 'STYLE ANCHOR: Photorealistic 3D cinematic render — high-end semi-realistic 3D CGI with refined East Asian faces, physically based PBR materials, subsurface scattering on skin, real woven fabric with natural folds, rich tactile textures, warm golden-hour diffused lighting, volumetric haze, cinematic depth of field, crisp sculpted forms, volumetric and physically grounded, NOT flat, NOT cel-shaded.',
};
const MARK = '[STYLE ANCHOR v1]';
const VISUAL = new Set(['character', 'scene', 'prop', 'costume', 'age', 'other']);

const [pid, kind, ...rest] = process.argv.slice(2);
const apply = rest.includes('--apply');
if (!pid || !ANCHORS[kind]) { console.error('用法: node scripts/inject-style-into-assets.mjs <projectId> <manhua|photo> [--apply]'); process.exit(1); }
const project = Projects.get(pid);
if (!project) throw new Error('项目不存在：' + pid);
const block = '\n\n' + MARK + '\n' + ANCHORS[kind];

let n = 0;
const patches = [];
for (const a of Assets.list(pid).filter((x) => VISUAL.has(x.category))) {
  const old = String(a.prompt || '');
  if (!old.trim()) continue;
  let next = old;
  if (next.includes(MARK)) {
    // 已注入过：替换标记块内容（保留标记前正文）
    const i = next.indexOf(MARK);
    next = next.slice(0, i).replace(/\s+$/, '') + block;
  } else {
    next = next.replace(/\s+$/, '') + block;
  }
  if (next === old) continue;
  n++;
  if (apply) patches.push([a.id, { prompt: next, image_path: '', prompt_used: '', status: 'pending', error: '' }]);
}
console.log(`${apply ? '已执行' : '[预览]'} 项目: ${project.name} | 风格: ${kind} | 素材注入 ${n} 条`);
if (apply) {
  for (const [id, p] of patches) Assets.update(id, p);
  console.log('完成：素材 prompt 已按项目风格区分，旧图已清待重做。');
} else console.log('预览未写库。');
