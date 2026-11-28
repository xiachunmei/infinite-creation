// 按镜首尾帧衔接：上一镜的尾帧 → 下一镜的首帧。
//
// 分镜被拆成 <10s 的短镜后，每一镜都独立生成、重新抽 seed，没有任何跨镜 latent 记忆，
// 于是同一场戏的两个相邻镜头切点会明显跳动。这里在「上一镜有可用视频」时抽它的最后一帧，
// 写进下一镜的首帧图并把下一镜切到 first_last 模式：有尾帧则走 FLF2V，没有尾帧则走
// i2v（第一张图当首帧），两种情况都以这张图起画，切点自然接上。
//
// 是否衔接由 shots.continuity_next（用户开关 / Agent 初判）决定，默认关闭 —— 场景切换、
// 时间跳跃、情绪断裂的镜头不应该被强行接上。

import fs from 'node:fs';
import path from 'node:path';
import { Shots } from './db.js';
import { resolveProjectPath } from './refs.js';
import { extractLastFrame } from './ffmpeg.js';
import { logger } from './logger.js';

// 只在渲染/选择候选真正改变了分镜的媒体模式时返回 true，供批量章节生成判断「prepared 已过期」。
export function continuityShotChanged(fresh, preparedShot) {
  if (!fresh || !preparedShot) return false;
  return fresh.mode !== preparedShot.mode
    || fresh.first_frame_path !== preparedShot.first_frame_path
    || fresh.last_frame_path !== preparedShot.last_frame_path
    || fresh.reference_image_path !== preparedShot.reference_image_path;
}

// 从同一章 idx+1 找下一镜。idx 是章内唯一键，跨章的第一镜不算「连续镜头」。
export function nextShotOf(projectId, shot) {
  if (!shot || !shot.chapter) return null;
  return Shots.list(projectId).find((s) => s.chapter === shot.chapter && Number(s.idx) === Number(shot.idx) + 1) || null;
}

// 抽尾帧并写入下一镜。失败只记日志、不抛给调用方：衔接是增强项，不能让一次成功出片
// 因为 ffmpeg 抽帧失败而回滚成 failed。
export async function propagateContinuity(projectId, shotId, { isAborted } = {}) {
  const shot = Shots.get(shotId);
  if (!shot || !shot.continuity_next || !shot.video_path) return null;
  if (isAborted && isAborted()) return null;
  const next = nextShotOf(projectId, shot);
  if (!next) return null;

  const videoAbs = resolveProjectPath(projectId, shot.video_path);
  if (!videoAbs || !fs.existsSync(videoAbs)) {
    logger.warn('首尾帧衔接跳过：上一镜视频文件不存在 ' + shot.video_path);
    return null;
  }
  // 固定文件名（按源镜 id）：重复生成覆盖同一张，不会每次衔接都留下孤儿文件。
  const rel = 'shots/continuity_' + shot.id + '.png';
  const outAbs = resolveProjectPath(projectId, rel);
  if (!outAbs) return null;
  const tmp = outAbs + '.tmp';
  try {
    await extractLastFrame(videoAbs, tmp);
    // Windows 上 rename 覆盖同名文件会失败；先删旧的（同一源镜的上一版衔接帧）。
    try { if (fs.existsSync(outAbs)) fs.unlinkSync(outAbs); } catch {}
    fs.renameSync(tmp, outAbs);
  } catch (e) {
    try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch {}
    logger.warn('首尾帧衔接失败（尾帧抽取）：' + (e && e.message ? e.message : String(e)));
    return null;
  }

  Shots.update(shot.id, { last_frame_path: rel });
  // 下一镜已有的尾帧（用户手动上传 / 上一次衔接生成）保留 → 走首尾帧两图；
  // 没有尾帧 → first_last 单图模式会自动落到 i2v 工作流，用这张图当首帧。
  const patch = { first_frame_path: rel, mode: 'first_last' };
  if (isAborted && isAborted()) return null;
  Shots.update(next.id, patch);
  return { source_shot_id: shot.id, next_shot_id: next.id, frame_path: rel, has_last_frame: !!next.last_frame_path };
}
