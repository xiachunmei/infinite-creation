// 画风 / 市场变更后的生成物失效：只清 DB 引用与状态，不删磁盘文件，不启动任务。
// clearOutputs=false 时只清提示词扩写缓存，保留已生成产物（用于自动重出关闭的场景）。
import { Assets } from './db.js';
import { logger } from './logger.js';

const VISUAL_CATEGORIES = new Set(['character', 'scene', 'prop']);

export function invalidateStyleDerivedAssets(projectId, { clearOutputs = true, reason = '画风变更' } = {}) {
  const result = { visual: 0, voice: 0, skipped: 0 };
  for (const a of Assets.list(projectId)) {
    if (String(a.source || '') === 'uploaded' || a.status === 'generating') {
      result.skipped++;
      continue;
    }
    const isVisual = VISUAL_CATEGORIES.has(a.category);
    const isVoice = a.category === 'character' || a.category === 'voice';
    const hasMusicCache = a.category === 'music' && !!a.params?.caption_rewrite;
    if (!isVisual && !isVoice && !hasMusicCache) continue;
    const params = { ...(a.params || {}) };
    const patch = {};
    if (isVisual) {
      delete params.prompt_rewrite;
      if (clearOutputs) Object.assign(patch, { image_path: '', prompt_used: '' });
      result.visual++;
    }
    if (isVoice) {
      delete params.voice_prompt_rewrite;
      if (clearOutputs) Object.assign(patch, { voice_ref: '', audio_path: '', voice_desc_used: '' });
      result.voice++;
    }
    if (hasMusicCache) {
      delete params.caption_rewrite;
      result.music = (result.music || 0) + 1;
    }
    if (clearOutputs) Object.assign(patch, { status: 'pending', error: '' });
    patch.params = params;
    Assets.update(a.id, patch);
  }
  logger.info(reason + '：生成物已标记待重出', { projectId, ...result, clearOutputs });
  return result;
}
