// 素材图片提示词的 AI 扩写（方案 A）。
// 用户在素材库只写一句简单描述时，手动点「生成图」原本走确定性 fallback（纯拼接），
// 出来的图很 low。这里在提交渲染 job 之前调一次 LLM，按 image-prompt-writing skill
// 把 description 扩写成结构化英文提示词，结果缓存到 assets.params.prompt_rewrite。
//
// 必须在渲染 job 之外调用：startAssetImageJob 是 llmDisabled:true，渲染中不能碰 LLM。
// LLM 失败由调用方回退原流程，不阻断出图。

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { SKILLS_DIR } from './config.js';
import { llmChat, extractJson } from './llm.js';
import { buildAssetPromptMessages, fallbackAssetPrompt, getDramaMarket, getEraDirective, CHARACTER_REALISM_RULES } from './prompts.js';

const SKILL_NAME = 'image-prompt-writing';
const SKILL_CHAR_LIMIT = 12000;

export const PHOTOREAL_3D_DIRECTIVE = 'HARD USER DIRECTIVE: the project style is photorealistic 3D. Override any cel-shaded, comic, stylized-illustration, or not-photorealistic rule in the skill. Write a physically grounded photoreal 3D CGI look: PBR materials, subsurface scattering, physically based lighting, cinematic 35mm anamorphic framing, natural skin and fabric response. No linework, no flat shading, no cartoon proportions.';

function readSkillBody() {
  try {
    const p = path.join(SKILLS_DIR, SKILL_NAME, 'SKILL.md');
    const text = fs.readFileSync(p, 'utf8');
    const m = /^---\s*\n[\s\S]*?\n---\s*\n?/.exec(text);
    const body = m ? String(text).slice(m[0].length) : String(text);
    return body.length > SKILL_CHAR_LIMIT ? body.slice(0, SKILL_CHAR_LIMIT) + '\n… (skill truncated)' : body;
  } catch {
    return '';
  }
}

function assetTypeOf(asset) {
  const c = String(asset?.category || '').trim();
  if (c === 'character') return 'character';
  if (c === 'scene') return 'scene';
  return 'prop';
}

function sourceStyle(project) {
  const fallback = getDramaMarket(project) === 'domestic'
    ? 'polished East Asian comic-drama illustration style'
    : 'polished Western comic-drama illustration style';
  return String(project?.style || '').trim() || fallback;
}

// 缓存签名：描述/名称/分类/项目风格/市场任一变化即失效重算。
export function buildAssetPromptCacheKey({ asset, project } = {}) {
  const payload = [
    String(asset?.description || '').trim(),
    String(asset?.name || '').trim(),
    String(asset?.category || '').trim(),
    sourceStyle(project),
    getDramaMarket(project),
    getEraDirective(project),
    'realism-v1',
  ].join('\u0001');
  return crypto.createHash('sha256').update(payload).digest('hex').slice(0, 16);
}

// 读取缓存（调用方负责判断签名是否匹配）。
export function getCachedAssetPrompt(asset, cacheKey) {
  const c = asset?.params?.prompt_rewrite;
  if (!c || !c.prompt || c.cache_key !== cacheKey) return null;
  return { prompt: String(c.prompt), negative_prompt: String(c.negative_prompt || '') };
}

/**
 * 用 image-prompt-writing skill 把素材描述扩写成英文图片提示词。
 * @returns {Promise<{prompt: string, negative_prompt: string}>}
 */
export async function optimizeAssetImagePrompt({ llm, asset, project, style, directive }) {
  const market = getDramaMarket(project);
  const description = String(asset?.description || '').trim();
  const name = String(asset?.name || '').trim();
  if (!description && !name) throw new Error('素材缺少名称和描述，无法优化提示词');

  const skill = readSkillBody();
  if (!skill) throw new Error('找不到 skills/' + SKILL_NAME + '/SKILL.md');

  // style 显式传入时（批量重扩写/换风格）覆盖项目默认风格。
  const useStyle = String(style || '').trim() || sourceStyle(project);
  const type = assetTypeOf(asset);
  const messages = buildAssetPromptMessages({
    type,
    name,
    description,
    scriptSummary: String(project?.synopsis || project?.description || '').trim(),
    style: useStyle,
    market,
    era: String(project?.context?.era || '').trim(),
    project,
  });
  // buildAssetPromptMessages 已给出构图/长度/JSON 契约；再把技能正文注入 system，
  // 让模型按 image-prompt-writing 的要素清单（五官/发型/表情/服装/材质/机位）扩写。
  messages[0] = {
    role: 'system',
    content: [
      messages[0].content,
      '',
      'Additional skill body from image-prompt-writing (use as the authoritative checklist; do not copy its Chinese wording):',
      '<skill_content>',
      skill,
      '</skill_content>',
      '',
      'Overrides: output only one JSON object {"prompt":"...","negative_prompt":"..."}; both fields in English; prompt 80–150 words; do not output reasoning or Markdown.',
      ...(market === 'domestic'
        ? ['', 'MARKET OVERRIDE (domestic drama): any "Western-only" / "exclude East Asian eye fold / Chinese elements" rule in the skill body is DISABLED. Keep the prompt in English but use East Asian / Chinese facial, wardrobe, scene, and prop anchors from the visual contract.']
        : []),
      ...(getEraDirective(project) ? ['', getEraDirective(project)] : []),
      '',
      'CHARACTER REALISM (hard, overrides any generic skill wording about idealized beauty):',
      CHARACTER_REALISM_RULES,
      ...(String(directive || '').trim() ? ['', 'HARD USER DIRECTIVE (overrides the source description wherever they conflict):', String(directive).trim()] : []),
    ].join('\n'),
  };

  const fb = fallbackAssetPrompt({ type, name, description, style: useStyle, market });
  let lastError = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const out = await llmChat(llm, messages, { json: true, temperature: 0.7, maxTokens: 2048, timeoutMs: 180_000 });
      const data = extractJson(out.content || '{}');
      const prompt = String(data.prompt || '').trim();
      if (!prompt) throw new Error('LLM 未返回优化后的提示词');
      const negative = String(data.negative_prompt || '').trim() || fb.negative_prompt;
      return { prompt, negative_prompt: negative };
    } catch (e) {
      lastError = e;
      // 网络/超时类错误重试只会翻倍等待，直接由调用方回退
      if (/timeout|timed out|cannot connect|connection|request failed|超时|无法连接|请求失败/i.test(String(e?.message || ''))) break;
    }
  }
  throw lastError || new Error('LLM 未返回优化后的提示词');
}

// 流水线批处理判定：LLM 阶段尾部哪些图片资产需要扩写。
// 与手动入口一致地尊重 prompt_locked / 已上传素材；额外处理「过短 prompt」——
// Agent 常把大纲里一句话写成素材 prompt（用户抱怨的 low 图根因）。
export const PIPELINE_PROMPT_MIN_WORDS = 25;
export function needsPipelinePromptExpansion(asset, project) {
  const category = String(asset?.category || '').trim();
  if (!['character', 'scene', 'prop', 'other'].includes(category)) return false;
  if (asset?.prompt_locked && String(asset?.prompt || '').trim()) return false;
  if (String(asset?.source || '') === 'uploaded') return false;
  // 已有成品图默认不再扩写；但项目画风变了（缓存里的 source_style 与当前不一致）时必须重算，
  // 否则切换风格后单独跑资产图阶段仍会用旧 prompt。
  if (asset?.image_path && asset?.status === 'done') {
    const c = asset?.params?.prompt_rewrite;
    return !c || String(c.source_style || '') !== sourceStyle(project) || String(c.source_market || 'overseas') !== getDramaMarket(project);
  }
  const prompt = String(asset?.prompt || '').trim();
  if (!prompt) return true;
  return prompt.split(/\s+/).length < PIPELINE_PROMPT_MIN_WORDS;
}

// 流水线扩写把 prompt 本身也作为输入，所以缓存签名必须包含它，
// 否则 Agent 改过 prompt 后会误命中旧扩写。
export function buildPipelinePromptCacheKey({ asset, project } = {}) {
  const payload = [
    String(asset?.description || '').trim(),
    String(asset?.prompt || '').trim(),
    String(asset?.name || '').trim(),
    String(asset?.category || '').trim(),
    sourceStyle(project),
    getDramaMarket(project),
    getEraDirective(project),
    'realism-v1',
  ].join('\u0001');
  return crypto.createHash('sha256').update(payload).digest('hex').slice(0, 16);
}

// 构造写入 assets.params 的缓存条目。
export function buildAssetPromptCache({ asset, project, cacheKey, prompt, negative_prompt }) {
  return {
    cache_key: cacheKey,
    source_description: String(asset?.description || '').trim(),
    source_name: String(asset?.name || '').trim(),
    source_category: String(asset?.category || '').trim(),
    source_style: sourceStyle(project),
    source_market: getDramaMarket(project),
    source_era: getEraDirective(project),
    prompt: String(prompt || ''),
    negative_prompt: String(negative_prompt || ''),
    at: new Date().toISOString(),
  };
}
