// 素材提示词定稿：去重 + 统一硬规则 + 锁定。
// 用法: node scripts/optimize-asset-prompts-final.mjs <projectId> [--apply]
//   - 幂等：剥离旧规则块后重写为单个 [FINAL ASSET RULES v1] 块。
//   - 保留每条素材自身的描述正文，只删重复句和旧规则块。
//   - 场景/道具带空镜规则；人物带人脸与表演规则；全部带宋代 + 照片级 3D。
//   - 写完设 prompt_locked=1，素材阶段/Agent 均不会覆盖。

import { getDb, Assets } from '../lib/core/index.js';

const MARK = '[FINAL ASSET RULES v1]';
const OLD_MARKS = ['[CHARACTER REALISM v1]', '[SONG VISUAL v1]', '[STYLE ANCHOR v1]', '[EMPTY PLATE v1]'];
const VISUAL = new Set(['character', 'scene', 'prop', 'costume', 'age', 'other']);
const CHARACTER_LIKE = new Set(['character', 'costume', 'age']);
const EMPTY_LIKE = new Set(['scene', 'prop', 'other']);

const COMMON = [
  'HISTORICAL STYLE (hard): Song dynasty (960–1279) only. Wardrobe, hairstyles, architecture, props, social details and palette must be Song Chinese rural/market-town appropriate — celadon grey, rice white, ochre, ink green, pale lotus pink. No other dynasty, no modern elements.',
  'RENDER (hard): photorealistic 3D CGI, physically grounded PBR materials, subsurface scattering on skin, real woven fabric with natural folds, tactile wood/mud/metal surfaces, warm golden-hour diffused light, soft volumetric haze, cinematic depth of field, contact shadows. Not flat, not cel-shaded, not line art, not live-action photography.',
];
const FACE_RULE = 'FACE & PERFORMANCE (hard): unique role-appropriate East Asian face with varied bone structure, brows, eyes, nose, jaw and life-worn skin. No identical idol/influencer faces, no plastic or airbrushed skin. Natural restrained acting and eye contact, never lined-up camera-staring portrait poses. Hair and beards show natural strand variation and unevenness.';
const EMPTY_RULE = 'EMPTY PLATE (hard): no humans, figures, silhouettes, hands, faces, human shadows, mannequins or statues resembling people anywhere in the frame. Environment/prop only.';

function blockFor(category) {
  const rules = [...COMMON];
  if (CHARACTER_LIKE.has(category)) rules.splice(1, 0, FACE_RULE);
  if (EMPTY_LIKE.has(category)) rules.push(EMPTY_RULE);
  return '\n\n' + MARK + '\n' + rules.join('\n');
}

function stripOldBlocks(s) {
  const positions = [...OLD_MARKS, MARK].map((m) => s.indexOf(m)).filter((i) => i >= 0);
  const body = positions.length ? s.slice(0, Math.min(...positions)) : s;
  return body.replace(/\s+$/, '');
}

function dedupeSentences(s) {
  const parts = s.split(/(?<=[.!?;。！？；])\s+|\n+/).map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const seen = new Set();
  const out = [];
  let removed = 0;
  for (const p of parts) {
    const key = p.toLowerCase();
    if (seen.has(key)) { removed++; continue; }
    seen.add(key);
    out.push(p);
  }
  return { text: out.join(' '), removed };
}

const [pid, ...rest] = process.argv.slice(2);
const apply = rest.includes('--apply');
if (!pid) {
  console.error('用法: node scripts/optimize-asset-prompts-final.mjs <projectId> [--apply]');
  process.exit(1);
}
const db = getDb();
const assets = db.prepare('SELECT * FROM assets WHERE project_id=?').all(pid).filter((a) => VISUAL.has(a.category));
const plans = [];
let dupRemoved = 0;
for (const a of assets) {
  const old = String(a.prompt || '');
  const stripped = stripOldBlocks(old);
  const { text, removed } = dedupeSentences(stripped);
  dupRemoved += removed;
  const next = text + blockFor(a.category);
  plans.push([a.id, next, old.length, next.length]);
}
const mode = apply ? '已执行' : '[预览]';
console.log(`${mode} 视觉素材 ${assets.length} 条 | 去除重复句 ${dupRemoved} 句`);
console.log(`${mode} 平均长度 ${Math.round(plans.reduce((n, p) => n + p[2], 0) / (plans.length || 1))} → ${Math.round(plans.reduce((n, p) => n + p[3], 0) / (plans.length || 1))}`);
if (!apply) {
  console.log('预览未写库。确认后加 --apply。');
} else {
  for (const [id, prompt] of plans) {
    Assets.update(id, { prompt, prompt_locked: 1, prompt_used: '', status: 'pending', error: '' });
  }
  const after = db.prepare('SELECT category,prompt,prompt_locked FROM assets WHERE project_id=?').all(pid).filter((a) => VISUAL.has(a.category));
  console.log(JSON.stringify({ total: after.length, withFinalBlock: after.filter((a) => String(a.prompt || '').includes(MARK)).length, locked: after.filter((a) => a.prompt_locked).length, empty: after.filter((a) => !String(a.prompt || '').trim()).length }));
}
