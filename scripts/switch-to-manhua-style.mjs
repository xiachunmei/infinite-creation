// 把项目从「照片级3D」调回「AI漫剧风」：保留立体质感，减弱 PBR/毛孔等照片写实词，
// 加回风格化面孔与统一调色。只改原项目的 style / style.md / 素材与视频提示词中的风格锚句。
// 用法: node scripts/switch-to-manhua-style.mjs <projectId> [--apply]

import fs from 'node:fs';
import path from 'node:path';
import { Projects, Assets, Shots, projectDir } from '../lib/core/index.js';

const OLD = 'Trending Chinese 3D AI-manhua motion-comic aesthetic for a sweet countryside romance, high-end semi-realistic 3D CGI render with refined East Asian faces and delicate anime-influenced proportions, physically based PBR materials, soft subsurface scattering on skin, real woven fabric with natural folds, rich tactile textures, warm golden-hour diffused lighting, gentle volumetric haze, cinematic shallow depth of field, cozy pastoral palette of cream, pale jade, warm ochre and soft rose, intimate romantic framing with tender glances and gentle gestures, detailed rustic Chinese village setting, strong three-dimensional volume and soft dimensional shading, crisp sculpted forms — volumetric, not flat, no cel-shading, no line art, no flat 2D cartoon, not live-action photography';
const NEW = 'Trending Chinese AI-manhua motion-comic series aesthetic for a sweet countryside romance, refined stylized 3D animation render with delicate East Asian faces, clean sculpted features and graceful anime-influenced proportions, soft dimensional shading with gentle painted texture, subtle fabric folds and tactile detail, unified low-saturation cinematic color grading, warm golden-hour light with soft haze, shallow depth of field, cozy pastoral palette of cream, pale jade, warm ochre and soft rose, expressive story-driven acting with tender glances, detailed rustic Song-dynasty village setting, clearly a polished animated series render with real volume and depth — dimensional and beautifully stylized, not flat 2D, not photorealistic live-action photography';

const MD_ADD = `\n\n## 画风校准（AI 漫剧，非照片级写实）\n本项目为 AI 漫剧风：看得出是精良 3D 动画渲染，但不追求照片级毛孔/织物物理真实。保留体积感、层次光影与统一低饱和调色；面部与材质做适度风格化处理，禁用照片写实 / 真人 COS 质感。\n风格锚：${NEW}\n`;

const [pid, ...rest] = process.argv.slice(2);
const apply = rest.includes('--apply');
if (!pid) { console.error('用法: node scripts/switch-to-manhua-style.mjs <projectId> [--apply]'); process.exit(1); }
const project = Projects.get(pid);
if (!project) throw new Error('项目不存在：' + pid);

function swap(t) {
  const s = String(t || '');
  if (!s.includes(OLD)) return s;
  return s.split(OLD).join(NEW);
}

let aN = 0, sN = 0;
const aPatch = [], sPatch = [];
for (const a of Assets.list(pid)) {
  const old = String(a.prompt || ''), next = swap(old);
  if (next === old) continue;
  aN++;
  if (apply) aPatch.push([a.id, { prompt: next, prompt_used: '' }]);
}
for (const s of Shots.list(pid)) {
  const old = String(s.video_prompt || ''), next = swap(old);
  if (next === old) continue;
  sN++;
  if (apply) sPatch.push([s.id, { video_prompt: next, video_prompt_used: '' }]);
}
console.log(`${apply ? '已执行' : '[预览]'} 项目: ${project.name} | 素材风格锚替换 ${aN} 条 | 视频风格锚替换 ${sN} 条`);
if (apply) {
  for (const [id, p] of aPatch) Assets.update(id, p);
  for (const [id, p] of sPatch) Shots.update(id, p);
  Projects.update(pid, { style: NEW });
  const mdPath = path.join(projectDir(pid), 'context', 'style.md');
  try {
    let md = fs.readFileSync(mdPath, 'utf8');
    if (!md.includes('画风校准（AI 漫剧')) fs.writeFileSync(mdPath, md.replace(/\s+$/, '') + MD_ADD, 'utf8');
  } catch {}
  console.log('完成：原项目已切为 AI 漫剧风；对照项目保持照片级3D不变。');
} else console.log('预览未写库。');
