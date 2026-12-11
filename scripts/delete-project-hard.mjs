// 硬删除项目：与 DELETE /api/projects/:id 同一安全顺序，可在命令行重复使用。
// 用法: node scripts/delete-project-hard.mjs <projectId> [--apply]
//   - 缺省 dry-run；--apply 才真正删除。
//   - 先停 running/queued 任务（占渲染槽的再打断一次），再删数据库行，最后删磁盘目录。

import fs from 'node:fs';
import { Projects, Jobs, loadConfig, interruptTask, projectDir } from '../lib/core/index.js';
import { stopJob, holdsRenderSlot } from '../lib/agent/job-runner.js';

const [pid, ...rest] = process.argv.slice(2);
const apply = rest.includes('--apply');
if (!pid) {
  console.error('用法: node scripts/delete-project-hard.mjs <projectId> [--apply]');
  process.exit(1);
}

const project = Projects.get(pid);
if (!project) throw new Error('项目不存在，拒绝删除目录：' + pid);

const active = Jobs.list(pid).filter((j) => j.status === 'running' || j.status === 'queued');
const needsInterrupt = active.some((j) => holdsRenderSlot(j.id));
const dir = projectDir(pid);
const mode = apply ? '已执行' : '[预览]';
console.log(`${mode} 项目: ${project.name} (${pid})`);
console.log(`${mode} 活动任务: ${active.length} 条${needsInterrupt ? '（需打断渲染槽）' : ''}`);
console.log(`${mode} 磁盘目录: ${dir}`);

if (!apply) {
  console.log('预览未删除。确认后加 --apply。');
} else {
  for (const j of active) stopJob(j.id);
  if (needsInterrupt) {
    try { await interruptTask(loadConfig()); } catch (e) { console.warn('打断渲染槽失败，继续删除：' + e.message); }
  }
  Projects.remove(pid);
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { console.warn('删除目录失败：' + e.message); }
  console.log(`完成：项目已删除，已停止任务 ${active.map((j) => j.id).join(', ') || '无'}。`);
}
