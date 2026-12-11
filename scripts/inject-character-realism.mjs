// 把「人物质感与表演硬规则」注入现有素材与视频提示词，并让 LLM 扩写缓存失效。
// 用法: node scripts/inject-character-realism.mjs <projectId> [--apply]
//   - 缺省 dry-run；--apply 才写库。
//   - 规则用 [CHARACTER REALISM v1] 标记，已有标记则跳过（幂等）。
//   - 只改提示词正文 + 清 prompt_rewrite 缓存（使下次扩写带上规则）；不清 *_used：
//     已有图/视频按 prompt !== prompt_used 自动待重做。用户手写 prompt_locked 资产跳过。
//   - 同步把规则段落写进 context/style.md，保证风格指南与提示词一致。

import fs from 'node:fs';
import path from 'node:path';
import { Projects, Assets, Shots, projectDir } from '../lib/core/index.js';
import { CHARACTER_REALISM_RULES } from '../lib/core/prompts.js';

const MARK = '[CHARACTER REALISM v1]';
const BLOCK = '\n\n' + MARK + '\n' + CHARACTER_REALISM_RULES;
const visualCategories = new Set(['character', 'scene', 'prop', 'costume', 'age', 'other']);

function inject(text) {
  const s = String(text || '');
  if (!s.trim()) return s;
  if (s.includes(MARK)) return s;
  return s.replace(/\s+$/, '') + BLOCK;
}

const [projectId, ...rest] = process.argv.slice(2);
const apply = rest.includes('--apply');
const forceLocked = rest.includes('--force-locked');
if (!projectId) {
  console.error('用法: node scripts/inject-character-realism.mjs <projectId> [--apply] [--force-locked]');
  process.exit(1);
}
const project = Projects.get(projectId);
if (!project) throw new Error('项目不存在：' + projectId);

const stats = { assets: 0, assetsLocked: 0, shots: 0, styleMd: 0 };
const assetPatches = [];
for (const a of Assets.list(projectId).filter((x) => visualCategories.has(x.category))) {
  const isLocked = a.prompt_locked && String(a.prompt || '').trim();
  if (isLocked && !forceLocked) { stats.assetsLocked++; continue; }
  const old = String(a.prompt || '');
  const next = inject(old);
  const hasCache = !!(a.params && a.params.prompt_rewrite);
  if (next === old) {
    // 文本没变：只有确实有旧扩写缓存时才需要失效；已含规则的锁定项不动，避免重复重出。
    if (!hasCache) continue;
    stats.assets++;
    if (apply) {
      const params = { ...(a.params || {}) };
      delete params.prompt_rewrite;
      assetPatches.push([a.id, { params }]);
    }
    continue;
  }
  stats.assets++;
  if (apply) {
    const patch = { prompt: next };
    if (hasCache) {
      const params = { ...(a.params || {}) };
      delete params.prompt_rewrite; // 触发下次扩写，系统提示已带规则
      patch.params = params;
    }
    // 文本被改动（含追加规则段）才清 used 触发重做。
    patch.prompt_used = '';
    assetPatches.push([a.id, patch]);
  }
}

const shotPatches = [];
for (const s of Shots.list(projectId)) {
  const old = String(s.video_prompt || '');
  const next = inject(old);
  if (next === old) continue;
  stats.shots++;
  if (apply) shotPatches.push([s.id, { video_prompt: next }]);
}

const mdPath = path.join(projectDir(projectId), 'context', 'style.md');
let mdNeeds = false;
try {
  const md = fs.readFileSync(mdPath, 'utf8');
  mdNeeds = !md.includes(MARK) && !md.includes('FACE INDIVIDUALITY:');
} catch { mdNeeds = true; }
if (mdNeeds) stats.styleMd = 1;

const mode = apply ? '已执行' : '[预览]';
console.log(`${mode} 项目: ${project.name}`);
console.log(`${mode} 素材提示词注入 ${stats.assets} 条（用户锁定跳过 ${stats.assetsLocked}${forceLocked ? '；强制模式：锁定项也注入并重出' : ''}）`);
console.log(`${mode} 视频提示词注入 ${stats.shots} 条`);
console.log(`${mode} style.md ${stats.styleMd ? '将追加规则段' : '已含规则'}`);

if (apply) {
  for (const [id, patch] of assetPatches) Assets.update(id, patch);
  for (const [id, patch] of shotPatches) Shots.update(id, patch);
  if (mdNeeds) {
    let md = '';
    try { md = fs.readFileSync(mdPath, 'utf8'); } catch {}
    fs.mkdirSync(path.dirname(mdPath), { recursive: true });
    fs.writeFileSync(mdPath, md.replace(/\s+$/, '') + '\n\n' + MARK + '\n## 人物质感与表演（硬约束）\n' + CHARACTER_REALISM_RULES + '\n', 'utf8');
  }
  console.log('完成。已注入规则；旧图/视频按 prompt≠used 自动待重做。');
} else {
  console.log('预览未写库。确认后加 --apply。');
}
