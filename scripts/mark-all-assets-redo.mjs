// 把指定项目的所有素材标记为待重做：清 image_path / audio_path / prompt_used / voice_desc_used，
// status=pending，error=''。不清 prompt / description / params，不删磁盘文件（重出会覆盖）。
// 注意 db.js 会把「done 且有图且 prompt_used 为空」的行回填 prompt_used=prompt，
// 所以必须同时清 image_path 并置 pending，才能真正触发重做。
// 用法: node scripts/mark-all-assets-redo.mjs <projectId> [--apply]

import { Projects, Assets } from '../lib/core/index.js';

const [pid, ...rest] = process.argv.slice(2);
const apply = rest.includes('--apply');
if (!pid) { console.error('用法: node scripts/mark-all-assets-redo.mjs <projectId> [--apply]'); process.exit(1); }
const project = Projects.get(pid);
if (!project) throw new Error('项目不存在：' + pid);

const all = Assets.list(pid);
const before = { total: all.length, withImage: all.filter((a) => a.image_path).length, done: all.filter((a) => a.status === 'done').length };
console.log(`${apply ? '已执行' : '[预览]'} 项目: ${project.name} | 素材 ${before.total} | 有图 ${before.withImage} | done ${before.done}`);
if (apply) {
  for (const a of all) {
    Assets.update(a.id, {
      image_path: '', audio_path: '', prompt_used: '', voice_desc_used: '',
      status: 'pending', error: '',
    });
  }
  const after = Assets.list(pid);
  console.log(`完成：pending ${after.filter((a) => a.status === 'pending').length}/${after.length} | 有图 ${after.filter((a) => a.image_path).length}`);
} else console.log('预览未写库。确认后加 --apply。');
