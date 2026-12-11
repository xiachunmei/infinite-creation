// 一次性收口：把项目统一到「照片级 3D」终稿风格。
// 用法: node scripts/finalize-photo-style.mjs <projectId> [--apply]
//   - 缺省 dry-run，只打印统计；--apply 才写库。
//   - 剥离已有规则块后按固定顺序重写：人物质感 → 宋代视觉 → 照片级 3D 风格锚。
//   - 保留手改正文（李大丫体格、三角色重写等），只替换残留的 AI 漫剧风格句。
//   - 清空旧图/旧视频候选与参考帧，全部标记 pending 以便直接重跑。

import fs from 'node:fs';
import path from 'node:path';
import { Projects, Assets, Shots, ShotVideos, projectDir, tx } from '../lib/core/index.js';
import { CHARACTER_REALISM_RULES, SONG_VISUAL_RULES } from '../lib/core/prompts.js';

const PHOTO_STYLE = 'Trending Chinese 3D AI-manhua motion-comic aesthetic for a sweet countryside romance, high-end semi-realistic 3D CGI render with refined East Asian faces and delicate anime-influenced proportions, physically based PBR materials, soft subsurface scattering on skin, real woven fabric with natural folds, rich tactile textures, warm golden-hour diffused lighting, gentle volumetric haze, cinematic shallow depth of field, cozy pastoral palette of cream, pale jade, warm ochre and soft rose, intimate romantic framing with tender glances and gentle gestures, detailed rustic Chinese village setting, strong three-dimensional volume and soft dimensional shading, crisp sculpted forms — volumetric, not flat, no cel-shading, no line art, no flat 2D cartoon, not live-action photography';

const PHOTO_ANCHOR = 'STYLE ANCHOR: Photorealistic 3D cinematic render — high-end semi-realistic 3D CGI with refined East Asian faces, physically based PBR materials, subsurface scattering on skin, real woven fabric with natural folds, rich tactile textures, warm golden-hour diffused lighting, volumetric haze, cinematic depth of field, crisp sculpted forms, volumetric and physically grounded, NOT flat, NOT cel-shaded.';

const MANHUA_STYLE = 'Trending Chinese AI-manhua motion-comic series aesthetic for a sweet countryside romance, refined stylized 3D animation render with delicate East Asian faces, clean sculpted features and graceful anime-influenced proportions, soft dimensional shading with gentle painted texture, subtle fabric folds and tactile detail, unified low-saturation cinematic color grading, warm golden-hour light with soft haze, shallow depth of field, cozy pastoral palette of cream, pale jade, warm ochre and soft rose, expressive story-driven acting with tender glances, detailed rustic Song-dynasty village setting, clearly a polished animated series render with real volume and depth — dimensional and beautifully stylized, not flat 2D, not photorealistic live-action photography';

const MARKS = ['[CHARACTER REALISM v1]', '[SONG VISUAL v1]', '[STYLE ANCHOR v1]'];
const VISUAL = new Set(['character', 'scene', 'prop', 'costume', 'age', 'other']);
const BLOCKS = '\n\n[CHARACTER REALISM v1]\n' + CHARACTER_REALISM_RULES +
  '\n\n[SONG VISUAL v1]\n' + SONG_VISUAL_RULES +
  '\n\n[STYLE ANCHOR v1]\n' + PHOTO_ANCHOR;

const STYLE_FIXES = [
  [MANHUA_STYLE, PHOTO_STYLE],
  [/Trending Chinese AI-manhua motion-comic series aesthetic/g, 'Photorealistic 3D cinematic render'],
  [/Trending Chinese 3D AI-manhua motion-comic aesthetic/g, 'Photorealistic 3D cinematic render'],
  [/refined stylized 3D animation render/g, 'high-end semi-realistic 3D CGI render'],
  [/gentle painted texture/g, 'rich tactile textures'],
  [/unified low-saturation cinematic color grading/g, 'warm golden-hour diffused lighting'],
  [/not flat 2D, not photorealistic live-action photography/g, 'not flat, not cel-shaded'],
  [/not photorealistic live-action photography/g, 'physically grounded'],
];

function stripMarkedBlocks(text) {
  const s = String(text ?? '');
  if (!s.trim()) return '';
  const positions = MARKS.map((m) => s.indexOf(m)).filter((i) => i >= 0);
  const body = positions.length ? s.slice(0, Math.min(...positions)) : s;
  return body.replace(/\s+$/, '');
}

function replaceStyleText(s) {
  let out = s;
  for (const [from, to] of STYLE_FIXES) {
    out = typeof from === 'string' ? out.split(from).join(to) : out.replace(from, to);
  }
  return out;
}

function normalize(text) {
  return replaceStyleText(stripMarkedBlocks(text)) + BLOCKS;
}

const [pid, ...rest] = process.argv.slice(2);
const apply = rest.includes('--apply');
if (!pid) {
  console.error('用法: node scripts/finalize-photo-style.mjs <projectId> [--apply]');
  process.exit(1);
}
const project = Projects.get(pid);
if (!project) throw new Error('项目不存在：' + pid);

const styleMd = `# 风格指南（style）· ${project.name}

## 总体美术（英文风格锚 · 所有 image_prompt / video_prompt 必须复述）
${PHOTO_STYLE}

## 画风定位
- 照片级 3D 电影渲染：高写实 3D CGI，体积感、接触阴影与真实材质优先；不是平涂动画，也不是真人实拍照片。
- 核心材质：PBR、皮肤次表面散射、真实织物褶皱、软体积光、浅景深；严禁线稿 / 赛璐璐 / 扁平 2D。
- 题材气质：宋代乡村种田甜宠——温暖、干净、松弛；表情与眼神细腻，动作克制。

## 宋代视觉（硬约束）
${SONG_VISUAL_RULES}

## 人物质感与表演（硬约束）
${CHARACTER_REALISM_RULES}

## 影调与色彩
- 主色：青瓷灰、米白、赭石、墨绿、淡莲粉；整体低饱和但有真实光照层次。
- 日景：暖金色斜射光、长而柔的影子、空气浮尘；黄昏段低角度暖橙，肤色通透不塑料。
- 阴影用暖褐不用纯黑；高光柔和不曝，脸保留毛孔、细纹与肤色变化。

## 镜头语言
- 16:9；中近景与中景为主，情绪反应多用 CU/MCU，劳作与环境用 LS/MLS。
- 运镜克制：慢推、跟拍横移、轻微手持；人物与场景自然互动，不排队看镜头。

## 光线
- 户外：暖 golden hour 柔光 + 轻体积雾，眼神光柔和。
- 室内：门缝 / 窗棂漏进一道暖光，落在半张脸上；环境补光偏冷形成冷暖对比。
- 夜景：低照度暖烛光，避免死黑。

## 材质
- 粗布有清晰织纹与磨白；土墙有颗粒与草筋；木头有年轮与油润手摸痕；水面有浮光与浮草。
- 皮肤保留细小颗粒、汗尘与细纹，不做塑料磨皮；布料必须有真实重量与褶皱。

## 硬性禁止
- 画面内不出现任何文字、招牌字、字幕、水印、logo、签名。
- 不做平涂、线稿、赛璐璐、扁平 2D 卡通；也不做真人实拍 COS 质感——目标是照片级 3D 渲染。
- 不做西式古装、欧美面孔、网红脸同质化；全部为中式宋代乡村造型。
- 不出现其他朝代、现代元素、塑料磨皮、整齐假发般的须发。
`;

const assets = Assets.list(pid).filter((a) => VISUAL.has(a.category));
const shots = Shots.list(pid);
const assetPlan = [];
const shotPlan = [];
let assetNorm = 0, shotNorm = 0, manhuaLeft = 0;

for (const a of assets) {
  const old = String(a.prompt || '');
  const next = normalize(old);
  if (next !== old) assetNorm++;
  if (next.includes(MANHUA_STYLE) || next.includes('Trending Chinese AI-manhua motion-comic series aesthetic')) manhuaLeft++;
  let params = a.params;
  if (params && Object.prototype.hasOwnProperty.call(params, 'prompt_rewrite')) {
    params = { ...params };
    delete params.prompt_rewrite;
  }
  const patch = {
    prompt: next,
    prompt_used: '',
    image_path: '',
    video_path: '',
    status: 'pending',
    error: '',
  };
  if (params !== a.params) patch.params = params;
  assetPlan.push([a.id, patch]);
}

for (const s of shots) {
  const old = String(s.video_prompt || '');
  const next = normalize(old);
  if (next !== old) shotNorm++;
  if (next.includes(MANHUA_STYLE) || next.includes('Trending Chinese AI-manhua motion-comic series aesthetic')) manhuaLeft++;
  shotPlan.push([s.id, {
    video_prompt: next,
    video_prompt_used: '',
    video_path: '',
    first_frame_path: '',
    last_frame_path: '',
    reference_image_path: '',
    status: 'pending',
    error: '',
  }]);
}

const styleChanged = String(project.style ?? '') !== PHOTO_STYLE;
const mdPath = path.join(projectDir(pid), 'context', 'style.md');
const mode = apply ? '已执行' : '[预览]';
console.log(`${mode} 项目: ${project.name}`);
console.log(`${mode} 视觉素材: ${assets.length} 条（正文改写 ${assetNorm}）| 视频提示词: ${shots.length} 条（正文改写 ${shotNorm}）`);
console.log(`${mode} 残留 AI 漫剧风格句: ${manhuaLeft} 条 | project.style ${styleChanged ? '将更新' : '已是终稿'}`);
console.log(`${mode} style.md 将重写为照片级 3D + 宋代 + 人物质感规则`);

if (!apply) {
  console.log('预览未写库。确认后加 --apply。');
} else {
  tx(() => {
    for (const [id, patch] of assetPlan) Assets.update(id, patch);
    for (const [id, patch] of shotPlan) Shots.update(id, patch);
    ShotVideos.deleteByProject(pid);
    Projects.update(pid, { style: PHOTO_STYLE });
    fs.mkdirSync(path.dirname(mdPath), { recursive: true });
    fs.writeFileSync(mdPath, styleMd, 'utf8');
  });
  console.log('完成：旧图/旧视频已清空，全部待重做；对照用的照片级风格已写入原项目。');
}
