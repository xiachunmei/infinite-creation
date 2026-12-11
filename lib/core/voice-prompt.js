// 音色提示词的性格化扩写。
// 现状：design_voice 直接把 asset.voice_desc 喂给 TTS，而 voice_desc 往往只有
// "young adult female, clear dry voice" 这种人口统计 + 一句音色，丢掉了 bible.md 里
// 的语速/情绪基线/口音/说话习惯。这里用 tts-voice-design skill 把两者合成
// 一段真正贴近人物性格的英文 voice_description，并生成匹配性格的自我介绍文案。
//
// 必须在渲染 job 之外调用（渲染阶段 llmDisabled:true）。LLM 失败由调用方跳过。

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { SKILLS_DIR } from './config.js';
import { llmChat, extractJson } from './llm.js';
import { getDramaMarket } from './prompts.js';

const SKILL_NAME = 'tts-voice-design';
const SKILL_CHAR_LIMIT = 8000;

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

// 从 bible.md 中截取该角色的整段（到下一个 "## " 标题为止），保留完整 Voice 行。
export function characterBibleBlock(bible, name) {
  const text = String(bible || '');
  const target = String(name || '').trim();
  if (!text || !target) return '';
  const lines = text.split('\n');
  const start = lines.findIndex((l) => /^##\s+/.test(l) && l.includes(target));
  if (start < 0) return '';
  const out = [lines[start]];
  for (let i = start + 1; i < lines.length; i++) {
    if (/^##\s+/.test(lines[i])) break;
    out.push(lines[i]);
  }
  return out.join('\n').trim();
}

export function buildVoiceCacheKey({ asset, project, bibleBlock }) {
  const payload = [
    String(asset?.name || '').trim(),
    String(asset?.description || '').trim(),
    String(asset?.voice_desc || '').trim(),
    String(bibleBlock || '').trim(),
    String(project?.style || '').trim(),
    getDramaMarket(project),
  ].join('\u0001');
  return crypto.createHash('sha256').update(payload).digest('hex').slice(0, 16);
}

export function getCachedVoicePrompt(asset, cacheKey) {
  const c = asset?.params?.voice_prompt_rewrite;
  if (!c || !c.voice_description || c.cache_key !== cacheKey) return null;
  return { text: String(c.text || ''), voice_description: String(c.voice_description || '') };
}

/**
 * 按人物性格扩写音色提示词。
 * @returns {Promise<{text: string, voice_description: string}>}
 */
export async function optimizeCharacterVoice({ llm, asset, project, bible }) {
  const skill = readSkillBody();
  if (!skill) throw new Error('找不到 skills/' + SKILL_NAME + '/SKILL.md');
  const name = String(asset?.name || '').trim();
  if (!name) throw new Error('素材缺少名称，无法扩写音色');
  const market = getDramaMarket(project);
  const domestic = market === 'domestic';

  const bibleBlock = characterBibleBlock(bible, name);
  const system = [
    'You are a professional voice-design prompt writer for Qwen3-TTS. Output only one JSON object.',
    '',
    '<skill_content>',
    skill,
    '</skill_content>',
    '',
    'Task: given the character profile and the existing short voice hint, write ONE voice-design payload that sounds unmistakably like this specific character.',
    'Rules:',
    ...(domestic
      ? [
          '- "voice_description" 必须用中文书写：先写性别与年龄段，再用具体可听的措辞描述音色、语速、吐字/口音、情绪基线与说话习惯，面向中文口播。',
          '- Use the full character profile (personality, role, relationships, spectral nature) — not just the short voice hint. Keep gender/age consistent with the hint.',
          '- 示例朗读文案必须是 8–15 个汉字的口语化中文自我介绍，并体现人物性格。',
          '- 两个字段全部用中文。不要推理，不要 Markdown。',
          '- 技能文档中「voice_description 必须是英文/20~30 字」等规则一律以本项目规则为准。',
        ]
      : [
          '- "voice_description" MUST start with gender + age group, then describe timbre, pace, articulation/accent, emotional baseline, and signature vocal habits in concrete audible terms.',
          '- Use the full character profile (personality, role, relationships, spectral nature) — not just the short voice hint. Keep gender/age consistent with the hint.',
          '- The example self-introduction must be 8–15 English words, colloquial, and carry the character attitude in its wording.',
          '- Both fields entirely in English. No reasoning, no Markdown.',
        ]),
    '- Output exactly: {"text":"...","voice_description":"..."}',
  ].join('\n');

  const user = [
    'Character name: ' + name,
    'Appearance / description: ' + String(asset?.description || '').trim(),
    'Existing voice hint (keep gender/age consistent, expand on it): ' + String(asset?.voice_desc || '').trim(),
    'Character bible profile:\n' + (bibleBlock || '(none)'),
    'Project style: ' + String(project?.style || '').trim(),
  ].join('\n');

  let lastError = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const out = await llmChat(llm, [{ role: 'system', content: system }, { role: 'user', content: user }], {
        json: true, temperature: 0.8, maxTokens: 2048, timeoutMs: 180_000,
      });
      const data = extractJson(out.content || '{}');
      const voice_description = String(data.voice_description || '').trim();
      if (!voice_description) throw new Error('LLM 未返回音色描述');
      const text = String(data.text || '').trim() || (domestic ? ('你好，我是' + name + '。') : ('Hi, I am ' + name + '.'));
      return { text, voice_description };
    } catch (e) {
      lastError = e;
      if (/timeout|timed out|cannot connect|connection|request failed|超时|无法连接|请求失败/i.test(String(e?.message || ''))) break;
    }
  }
  throw lastError || new Error('LLM 未返回音色描述');
}

export function buildVoiceRewriteCache({ asset, project, cacheKey, text, voice_description }) {
  return {
    cache_key: cacheKey,
    source_name: String(asset?.name || '').trim(),
    source_voice_desc: String(asset?.voice_desc || '').trim(),
    source_style: String(project?.style || '').trim(),
    source_market: getDramaMarket(project),
    text: String(text || ''),
    voice_description: String(voice_description || ''),
    at: new Date().toISOString(),
  };
}
