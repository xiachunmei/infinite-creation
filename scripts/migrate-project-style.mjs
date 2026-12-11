// 项目画风迁移：从旧「吉卜力水墨 / 半写平涂」迁移到「3D AI 漫剧 · GL 种田甜宠」。
// 用法: node scripts/migrate-project-style.mjs <projectId> [--apply]
//   - 缺省 dry-run 只打印统计。
//   - 只改 project.style、context/style.md、视觉资产的 prompt/video_prompt 文本；
//     清空 *_used 让渲染阶段自动标记「提示词已变更，需重做」。不删任何图片/视频文件。

import fs from 'node:fs';
import path from 'node:path';
import { Projects, Assets, Shots, projectDir } from '../lib/core/index.js';

const NEW_STYLE = 'Trending Chinese 3D AI-manhua motion-comic aesthetic for a sweet countryside romance, high-end semi-realistic 3D CGI render with refined East Asian faces and delicate anime-influenced proportions, physically based PBR materials, soft subsurface scattering on skin, real woven fabric with natural folds, rich tactile textures, warm golden-hour diffused lighting, gentle volumetric haze, cinematic shallow depth of field, cozy pastoral palette of cream, pale jade, warm ochre and soft rose, intimate romantic framing with tender glances and gentle gestures, detailed rustic Chinese village setting, strong three-dimensional volume and soft dimensional shading, crisp sculpted forms — volumetric, not flat, no cel-shading, no line art, no flat 2D cartoon, not live-action photography';

const OLD_ANCHOR = 'Chinese ancient rural historical comedy, warm earthy color palette, Studio Ghibli background style with Chinese ink wash texture, dusty and rustic atmosphere, semi-realistic anime style, soft diffused sunlight, cozy and sweet tone, cinematic lighting, highly detailed background, volumetric lighting, rich material textures (detailed wood grain, rough cotton, textured earth walls), subtle depth of field.';

const NEW_STYLE_MD = `# 风格指南（style）· 铁牛撞进秀才家（视频版）

## 总体美术（英文风格锚 · 所有 image_prompt / video_prompt 必须复述）
${NEW_STYLE}

## 画风定位
- 3D AI 漫剧 / 动态漫画质感：高写实 3D 渲染 + 东亚精致面孔 + 适度动漫化比例，介于纯写实电影与扁平 2D 之间。
- 核心是「立体」：PBR 材质、皮肤次表面散射、真实布料褶皱、软体积光、浅景深；严禁平涂 / 线稿 / 赛璐璐。
- 题材气质：GL 种田甜宠——温暖、干净、松弛、甜；人物面部表情与眼神要细腻，肢体动作温柔克制。

## 影调与色彩
- 主色：奶油白、浅青玉、暖赭石、褪色靛蓝；点缀柔粉与干草金。
- 日景：暖金色斜射光、长而柔的影子、空气浮尘；黄昏段低角度暖橙，肤色保持通透不塑料。
- 阴影用暖褐不用纯黑；高光柔和不曝，脸保留细腻肤色层次。

## 镜头语言
- 16:9；以中近景与中景为主，甜宠情绪与反应多用 CU/MCU，环境与劳作场景用 LS/MLS。
- 运镜克制：慢推、跟拍横移、轻微手持；文戏不甩镜头。
- 构图：人物站在画框留白处、头不顶边；土墙 / 门板 / 竹篱做前景遮挡增强纵深。

## 光线
- 户外：暖 golden hour 柔光 + 轻体积雾，眼神光柔和。
- 室内：门缝 / 窗棂漏进一道暖光，落在半张脸上；环境补光偏冷形成冷暖对比。
- 夜景：低照度暖烛光，避免死黑。

## 材质
- 粗布有清晰织纹与磨白；土墙有颗粒与草筋；木头有年轮与油润手摸痕；水面有浮光与浮草。
- 皮肤次表面散射、保留细小颗粒与汗尘，不做塑料磨皮；布料必须有真实重量与褶皱。

## 声音基调
- 环境：晚风、虫鸣、鸡叫、远处狗吠、门板吱呀、水沟扑通。
- 对白中文口播，配音色参考；不加字幕、不加画面文字。
- 音乐：轻快带憨劲的乡土小调，唢呐 / 竹笛 / 木鱼色。

## 硬性禁止
- 画面内不出现任何文字、招牌字、字幕、水印、logo、签名。
- 不做平涂、不做线稿、不做赛璐璐、不做扁平 2D 卡通；也不要真人实拍质感。
- 不做西式古装、不做欧美面孔；全部中式乡村造型。
`;

function migrate(text) {
  if (!text) return text;
  let out = String(text);
  // 1) 完整旧锚后缀（我们之前补的 Visual style: <旧锚>）
  out = out.split('Visual style: ' + OLD_ANCHOR).join('Visual style: ' + NEW_STYLE);
  // 2) 残留的旧风格标志短语（Agent 原生写进提示词的）
  out = out.replace(/Studio Ghibli[- ]inspired/gi, 'premium 3D AI-manhua');
  //  various word orders: "Studio Ghibli background style with/fused/blended with Chinese ink-wash texture"
  out = out.replace(/Studio Ghibli background style\s+(?:with|fused with|blended with|plus)\s+Chinese ink[- ]wash texture/gi, 'premium 3D AI-manhua rendering with soft dimensional shading');
  out = out.replace(/Chinese ink[- ]wash texture\s+(?:blended|fused|combined)\s+with\s+Studio Ghibli background style/gi, 'premium 3D AI-manhua rendering with soft dimensional shading');
  out = out.replace(/Chinese ink[- ]wash texture/gi, 'soft dimensional shading');
  out = out.replace(/Studio Ghibli background style/gi, 'premium 3D AI-manhua rendering');
  out = out.replace(/Studio Ghibli/gi, 'premium 3D AI-manhua');
  out = out.replace(/Ghibli[- ]?(?:style|like|inspired)/gi, '3D AI-manhua');
  out = out.replace(/\bGhibli\b/gi, '3D AI-manhua');
  out = out.replace(/ink[- ]?wash(?:\s+(?:texture|style|shading|rendering|look))?/gi, 'soft dimensional shading');
  out = out.replace(/sumi[- ]?e/gi, 'soft dimensional shading');
  out = out.replace(/semi-realistic anime style/gi, 'semi-realistic 3D CGI anime style with strong volume');
  out = out.replace(/semi-realistic anime rendering/gi, 'semi-realistic 3D CGI rendering with strong volume');
  out = out.replace(/semi-realistic anime/gi, 'semi-realistic 3D CGI anime');
  out = out.replace(/cel-shaded clean linework/gi, 'soft dimensional 3D shading');
  out = out.replace(/\bcel-shaded\b/gi, 'dimensional');
  out = out.replace(/flat illustration/gi, '3D render');
  return out;
}

const [projectId, ...rest] = process.argv.slice(2);
const apply = rest.includes('--apply');
if (!projectId) {
  console.error('用法: node scripts/migrate-project-style.mjs <projectId> [--apply]');
  process.exit(1);
}
const project = Projects.get(projectId);
if (!project) throw new Error('项目不存在：' + projectId);

const stats = { assets: 0, shots: 0, styleChanged: project.style !== NEW_STYLE };
const visualCategories = new Set(['character', 'scene', 'prop', 'costume', 'age']);

for (const a of Assets.list(projectId).filter((x) => visualCategories.has(x.category))) {
  const old = String(a.prompt || '');
  const next = migrate(old);
  if (next === old) continue;
  stats.assets++;
  if (apply) {
    const params = { ...(a.params || {}) };
    delete params.prompt_rewrite;
    const patch = { prompt: next, prompt_used: '', params };
    if (a.image_path) patch.status = 'pending';
    Assets.update(a.id, patch);
  }
}

for (const s of Shots.list(projectId)) {
  const old = String(s.video_prompt || '');
  const next = migrate(old);
  if (next === old) continue;
  stats.shots++;
  if (apply) Shots.update(s.id, { video_prompt: next, video_prompt_used: '' });
}

const mdPath = path.join(projectDir(projectId), 'context', 'style.md');
const mode = apply ? '已执行' : '[预览]';
console.log(`${mode} 项目: ${project.name}`);
console.log(`${mode} project.style ${stats.styleChanged ? '将更新为新锚' : '已是新锚'}`);
console.log(`${mode} 视觉资产提示词迁移 ${stats.assets} 条 | 分镜视频提示词迁移 ${stats.shots} 条`);
console.log(`${mode} style.md ${apply ? '已重写' : '待重写'}`);
if (!apply) console.log('预览未写库。确认后加 --apply。执行后资产图 / 分镜视频阶段会自动识别提示词变更并重做。');
else {
  Projects.update(projectId, { style: NEW_STYLE });
  fs.mkdirSync(path.dirname(mdPath), { recursive: true });
  fs.writeFileSync(mdPath, NEW_STYLE_MD, 'utf8');
  console.log('完成。新风格锚已写入 project.style 与 context/style.md。');
}
