// 把宋代视觉细节注入现有素材/视频提示词，并清 used 触发重做。
// 用法: node scripts/inject-song-visual.mjs <projectId> [--apply] [--force-locked]
//   - 缺省 dry-run；[SONG VISUAL v1] 标记保证幂等。
//   - --force-locked 才覆盖 prompt_locked 的手写素材；默认跳过。
//   - 只改提示词正文 + 清 prompt_used / video_prompt_used，不改剧本/分镜，不删文件。

import { Projects, Assets, Shots } from '../lib/core/index.js';
import { SONG_VISUAL_RULES } from '../lib/core/prompts.js';

const MARK = '[SONG VISUAL v1]';
const BLOCK = '\n\n' + MARK + '\n' + SONG_VISUAL_RULES;
const VISUAL = new Set(['character', 'scene', 'prop', 'costume', 'age', 'other']);

const [pid, ...rest] = process.argv.slice(2);
const apply = rest.includes('--apply');
const forceLocked = rest.includes('--force-locked');
if (!pid) { console.error('用法: node scripts/inject-song-visual.mjs <projectId> [--apply] [--force-locked]'); process.exit(1); }
const project = Projects.get(pid);
if (!project) throw new Error('项目不存在：' + pid);

function inject(t) {
  const s = String(t || '');
  if (!s.trim() || s.includes(MARK)) return s;
  return s.replace(/\s+$/, '') + BLOCK;
}

let aN = 0, sN = 0, lockedSkip = 0;
const aPatch = [], sPatch = [];
for (const a of Assets.list(pid).filter((x) => VISUAL.has(x.category))) {
  if (a.prompt_locked && !forceLocked) { lockedSkip++; continue; }
  const old = String(a.prompt || ''), next = inject(old);
  if (next === old) continue;
  aN++;
  if (apply) aPatch.push([a.id, { prompt: next, prompt_used: '' }]);
}
for (const s of Shots.list(pid)) {
  const old = String(s.video_prompt || ''), next = inject(old);
  if (next === old) continue;
  sN++;
  if (apply) sPatch.push([s.id, { video_prompt: next, video_prompt_used: '' }]);
}

const mode = apply ? '已执行' : '[预览]';
console.log(`${mode} 项目: ${project.name} | 素材注入 ${aN} 条（锁定跳过 ${lockedSkip}）| 视频注入 ${sN} 条`);
if (apply) {
  for (const [id, p] of aPatch) Assets.update(id, p);
  for (const [id, p] of sPatch) Shots.update(id, p);
  console.log('完成。旧图/视频按 prompt≠used 自动待重做。');
} else {
  console.log('预览未写库，确认后加 --apply（锁定项需再加 --force-locked）。');
}
