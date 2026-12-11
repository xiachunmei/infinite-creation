// 复制项目（含 chapters / assets / shots / reference_images / shot_videos / jobs 元数据），
// 新项目使用全新的 id，但提示词、状态、产物路径原样保留（产物文件仍指向原目录，避免复制大文件）。
// 用途：做画风对照——复制一份保留照片级3D风格，原项目再改成AI漫剧风。
// 用法: node scripts/clone-project.mjs <源projectId> <新项目名> [--apply]

import fs from 'node:fs';
import path from 'node:path';
import { getDb, Projects, projectDir, tx } from '../lib/core/index.js';
import { uid } from '../lib/core/utils.js';

const [srcId, name, ...rest] = process.argv.slice(2);
const apply = rest.includes('--apply');
if (!srcId || !name) { console.error('用法: node scripts/clone-project.mjs <源projectId> <新项目名> [--apply]'); process.exit(1); }
const src = Projects.get(srcId);
if (!src) throw new Error('源项目不存在：' + srcId);
const db = getDb();
const newId = uid();

const TABLES = [
  { table: 'chapters', cols: ['id', 'project_id', 'title', 'novel', 'script', 'volume', 'outline', 'seq', 'status', 'created_at', 'updated_at'] },
  { table: 'assets', cols: ['id', 'project_id', 'category', 'name', 'parent_id', 'description', 'voice_desc', 'prompt', 'prompt_used', 'prompt_locked', 'voice_desc_used', 'lyrics', 'max_duration', 'negative_prompt', 'voice_ref', 'image_path', 'audio_path', 'video_path', 'source', 'consistency_key', 'versions', 'params', 'status', 'error', 'created_at', 'updated_at'] },
  { table: 'shots', cols: ['id', 'project_id', 'idx', 'chapter', 'scene_name', 'camera', 'visual', 'dialogue', 'narration', 'sub_shots', 'prompt_id', 'duration', 'character_ids', 'scene_ids', 'prop_ids', 'costume_ids', 'age_ids', 'audio_ids', 'refs', 'resolution', 'aspect_ratio', 'mode', 'video_prompt', 'video_prompt_used', 'video_path', 'first_frame_path', 'last_frame_path', 'reference_image_path', 'seed', 'status', 'error', 'parent_shot_id', 'continuity_next', 'created_at', 'updated_at'] },
  { table: 'reference_images', cols: ['id', 'project_id', 'chapter_id', 'asset_id', 'name', 'image_path', 'mode', 'category', 'description', 'shared', 'origin', 'created_at'] },
  { table: 'shot_videos', cols: ['id', 'project_id', 'shot_id', 'idx', 'video_path', 'seed', 'selected', 'created_at', 'updated_at'] },
];

function cloneRows({ table, cols }) {
  const rows = db.prepare(`SELECT ${cols.join(',')} FROM ${table} WHERE project_id = ?`).all(srcId);
  return rows;
}

const counts = {};
for (const t of TABLES) counts[t.table] = cloneRows(t).length;
console.log(`${apply ? '将复制' : '[预览]'} 项目「${src.name}」→「${name}」`);
console.log(`新ID: ${newId} | 章节 ${counts.chapters} | 素材 ${counts.assets} | 分镜 ${counts.shots} | 参考图 ${counts.reference_images} | 分镜视频 ${counts.shot_videos}`);
if (!apply) { console.log('预览未写库。'); process.exit(0); }

const t = Date.now();
tx(() => {
  db.prepare(`INSERT INTO projects (id,name,type,drama_market,novel,idea,style,video_resolution,video_aspect_ratio,video_width,video_height,image_resolution,target_duration,context,status,enable_bgm,enable_subtitles,auto_script,auto_regenerate_on_style_change,created_at,updated_at)
    SELECT ?,?,type,drama_market,novel,idea,style,video_resolution,video_aspect_ratio,video_width,video_height,image_resolution,target_duration,context,'idle',enable_bgm,enable_subtitles,auto_script,auto_regenerate_on_style_change,?,? FROM projects WHERE id=?`)
    .run(newId, name, t, t, srcId);
  for (const { table, cols } of TABLES) {
    const set = cols.filter((c) => c !== 'id' && c !== 'project_id').map((c) => c + '=?').join(',');
    const idIdx = cols.indexOf('id'), pidIdx = cols.indexOf('project_id');
    const rows = db.prepare(`SELECT ${cols.join(',')} FROM ${table} WHERE project_id = ?`).all(srcId);
    const ins = db.prepare(`INSERT INTO ${table} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`);
    for (const r of rows) {
      const vals = cols.map((c, i) => {
        if (i === idIdx) return uid();
        if (i === pidIdx) return newId;
        return r[c] ?? null;
      });
      ins.run(...vals);
    }
  }
});

// 复制项目目录的 context/*.md（风格指南等文本文件），不复制大体积产物文件
const srcDir = projectDir(srcId), dstDir = projectDir(newId);
try {
  fs.mkdirSync(path.join(dstDir, 'context'), { recursive: true });
  for (const f of fs.readdirSync(path.join(srcDir, 'context'))) {
    const from = path.join(srcDir, 'context', f), to = path.join(dstDir, 'context', f);
    if (fs.statSync(from).isFile()) fs.copyFileSync(from, to);
  }
} catch (e) { console.log('context 文件复制跳过：' + e.message); }

const dst = Projects.get(newId);
console.log(`完成：新项目「${dst.name}」(${newId})，风格: ${String(dst.style || '').slice(0, 60)}…`);
