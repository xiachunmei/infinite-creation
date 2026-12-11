// 存量画面风格锚补齐：给缺少项目风格锚的分镜 video_prompt / 视觉资产 prompt 补写锚点。
// 用法: node scripts/backfill-style-anchor.mjs <projectId> [--apply]
//   - 缺省为 dry-run，只打印统计，不写数据库；加 --apply 才真正写。
//   - 只改提示词正文（prompt / video_prompt），保留 prompt_used / video_prompt_used 与 status：
//     现有渲染待办判定靠 prompt !== prompt_used，保留 used 即自动进入「待重生成」队列。
//   - 用户手写提示词（prompt_locked=1）跳过，不覆盖。
//   - 已含核心锚点词组的提示词跳过，不重复追加（可重复执行、幂等）。

import fs from 'node:fs';
import path from 'node:path';
import { Projects, Assets, Shots, projectDir, ensureStyleAnchor, styleAnchorPhrases } from '../lib/core/index.js';
import { IMAGE_ASSET_CATEGORIES, keepsUserPrompt } from '../lib/agent/tools.js';
import { isVariantAssetCategory } from '../lib/shared/index.js';

const [projectId, ...rest] = process.argv.slice(2);
const apply = rest.includes('--apply');
if (!projectId) {
  console.error('用法: node scripts/backfill-style-anchor.mjs <projectId> [--apply]');
  process.exit(1);
}

const project = Projects.get(projectId);
if (!project) throw new Error('项目不存在：' + projectId);

// 风格锚来源：优先 context/style.md 的纯英文段（与 project.style 一致但无中文括注），
// 回退到 project.style 经去括注处理。两者共用 ensureStyleAnchor 的判定逻辑。
function loadAnchor() {
  const mdPath = path.join(projectDir(projectId), 'context', 'style.md');
  try {
    const md = fs.readFileSync(mdPath, 'utf8');
    const line = md.split(/\r?\n/).map((s) => s.trim())
      .find((s) => s && !s.startsWith('#') && /Studio Ghibli|Visual style|Chinese ancient|ink wash/i.test(s));
    if (line) return line;
  } catch {}
  return String(project.style || '');
}

const anchor = loadAnchor();
if (!anchor || !styleAnchorPhrases(anchor).length) {
  throw new Error('项目没有可识别的画面风格锚，请先设置项目画面风格');
}

const visualCategories = new Set([...IMAGE_ASSET_CATEGORIES, ...['costume', 'age']]);
const stats = { shots: 0, assets: 0, shotsSkipped: 0, assetsSkipped: 0, lockedSkipped: 0, noPrompt: 0 };

// 分镜：只处理已写提示词但缺锚的镜头；空提示词不动（由 LLM 阶段补写）。
for (const s of Shots.list(projectId)) {
  const text = String(s.video_prompt || '');
  if (!text.trim()) { stats.noPrompt++; continue; }
  const next = ensureStyleAnchor(text, anchor);
  if (next === text) { stats.shotsSkipped++; continue; }
  stats.shots++;
  if (apply) Shots.update(s.id, { video_prompt: next });
}

// 资产：视觉类（含服装/年龄变体）才处理；voice 的 voice_desc 不涉及画面风格。
for (const a of Assets.list(projectId)) {
  if (!visualCategories.has(a.category) && !isVariantAssetCategory(a.category)) { stats.assetsSkipped++; continue; }
  const text = String(a.prompt || '');
  if (!text.trim()) { stats.noPrompt++; continue; }
  if (keepsUserPrompt(a)) { stats.lockedSkipped++; continue; }
  const next = ensureStyleAnchor(text, anchor);
  if (next === text) { stats.assetsSkipped++; continue; }
  stats.assets++;
  if (apply) Assets.update(a.id, { prompt: next });
}

const mode = apply ? '已执行' : '[预览]';
console.log(`${mode} 项目: ${project.name} (${projectId})`);
console.log(`${mode} 画面风格锚: ${anchor.slice(0, 120)}${anchor.length > 120 ? '…' : ''}`);
console.log(`${mode} 分镜提示词补齐 ${stats.shots} 条（跳过 ${stats.shotsSkipped}）`);
console.log(`${mode} 资产提示词补齐 ${stats.assets} 条（跳过 ${stats.assetsSkipped}，用户锁定 ${stats.lockedSkipped}，空提示词 ${stats.noPrompt}）`);
if (!apply) console.log('预览模式未写库；确认无误后加 --apply 执行。执行后视频/资产阶段会自动识别 prompt 变更并待重生成。');
