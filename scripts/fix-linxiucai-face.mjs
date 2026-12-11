// 林秀才脸部气质：从严肃锐利改为温厚、疲惫、风霜的老书生，文生图重出，保持锁定。
import { Assets } from '../lib/core/index.js';
import { createToolRuntime, runTool } from '../lib/agent/tools.js';

const PID = process.argv[2] || '1b951fb2-062e-4d82-856e-bc20ecacd670';

const NEG = [
  'blurry', 'low quality', 'pixelated', 'distorted', 'watermark', 'oversaturated', 'artificial', 'plastic-looking',
  'extra fingers', 'deformed hands', 'mutated hands', 'fused fingers', 'plastic skin', 'over-smoothed',
  'different identities', 'extra unrelated people', 'extra figures with different faces',
  'calligraphy', 'cel-shading', 'flat 2D cartoon', 'photorealistic photograph', 'young face', 'European features',
  // 锐利/刻薄/严厉 —— 重点封死
  'stern expression', 'severe expression', 'harsh face', 'sharp piercing gaze', 'intense staring eyes',
  'calculating expression', 'cunning face', 'sly face', 'shrewd sharp face', 'villainous face',
  'harsh angular brows', 'furrowed angry brow', 'thick lowered scowling brows',
  'thin tightly pressed lips', 'pursed angry mouth', 'downturned bitter mouth', 'frowning face',
  'aggressive face', 'authoritarian official face', 'cold aloof face', 'smug face',
].join(', ');

const PROMPT = [
  '16:9 character sheet on a warm cream background. Left third: chest-up three-quarter portrait of Lin Xiucai, a poor Northern Song village scholar and gentle fatherly supporting character in a GL sweet romance.',
  '',
  'FACE (kind weary weathered scholar, hard): a genuinely warm, tired old man in his fifties, a life-worn village schoolteacher. Long narrow face with high cheekbones but SOFT, slackened contours, not sharp or angular. Deep nasolabial smile lines and soft crow feet at the outer eyes. Eyelids heavy and slightly drooping, eyes narrow with a gentle unfocused warmth, never a sharp piercing or calculating stare; the gaze meets the viewer softly and looks slightly past them, as if lost in a fond thought. Brows thin, short and relaxed, gently arched, never knit into a frown or drawn down hard. A faint, kind half-smile rests at the corners of a relaxed mouth, lipsfull and soft, never thin pressed or bitter. Thin sparse moustache and short soft goatee, greying at the edges. Skin weathered by sun and years: uneven sun-faded tan, deep but gentle wrinkles, visible pores, faint age spots, dry texture, no smooth filter. Overall impression: benign, exhausted, quietly proud and endlessly patient — a kindly old scholar who notices everything and says little, with a warmth that puts others at ease. Absolutely no sternness, no sharpness, no cunning, no severity, no harshness, no villainous edge.',
  '',
  'BUILD: lean, medium height, slightly stooped shoulders, thin hands and wrists; quietly dignified rather than imposing. Ink-stained fingertips.',
  '',
  'HAIR: a plain dark grey-blue scholar cap over a low gathered knot, a few grey strands at the temples, natural uneven hairline.',
  '',
  'WARDROBE: faded but neat grey-blue round-collar zhidui robe with fine cotton texture and soft wrinkles at the elbows, a worn dark beizi over-robe, simple cloth belt, black cloth shoes. Song scholar clothing only; no silk, no official court robe, no modern elements.',
  '',
  'Right two thirds: full-body front, side and back turnaround from head to toe, uncropped, relaxed A-pose with arms slightly away from the torso and long ink-stained fingers at his sides. Identical gentle weary face, cap, outfit and palette across the close-up and all turnaround views.',
  '',
  'Mood: gentle exhaustion, quiet pride and benevolent concern — the scholar father who notices everything and says little, always ready with a kind reassuring half-smile. No text, no watermark.',
  '',
  '[PROJECT SPECIFIC v1]',
  'SONG CHARACTER DESIGN (hard): wardrobe, hairstyle and accessories must be Northern Song Chinese and match social class; women in straight-collar duijin beizi with baidie/pleated skirt, plain cloth shoes, simple braids or low buns; men in round-collar robes or zhidui, scholar cap where appropriate, coarse practical cloth for commoners. Every character must have a unique role-specific face and silhouette — never reuse another character facial structure, never identical idol/influencer faces. Protagonist visual priority: Li Daya must read instantly as the towering, broad-shouldered, sun-worn heroine; Lin Shiyin as the refined warm scholarly daughter; Lin Xiucai as the lean weathered kindly poor scholar with a gentle tired face. No modern styling, no plastic airbrushed skin.',
  '',
  '[FINAL ASSET RULES v1]',
  'HISTORICAL STYLE (hard): Song dynasty (960–1279) only. Wardrobe, hairstyles, architecture, props, social details and palette must be Song Chinese rural/market-town appropriate — celadon grey, rice white, ochre, ink green, pale lotus pink. No other dynasty, no modern elements.',
  'FACE & PERFORMANCE (hard): unique role-appropriate East Asian face with varied bone structure, brows, eyes, nose, jaw and life-worn skin. No identical idol/influencer faces, no plastic or airbrushed skin. Natural restrained acting and eye contact, never lined-up camera-staring portrait poses. Hair and beards show natural strand variation and unevenness.',
  'LIN XIUCAI FACE (hard): warm, benign and weary, never stern or sharp. Soft slackened facial contours, heavy drooping gentled eyelids, faint kind half-smile, relaxed thin brows, deep gentle smile lines. No piercing gaze, no scowl, no thin pressed lips, no cunning or severe expression.',
  'RENDER (hard): photorealistic 3D CGI, physically grounded PBR materials, subsurface scattering on skin, real woven fabric with natural folds, tactile wood/mud/metal surfaces, warm golden-hour diffused light, soft volumetric haze, cinematic depth of field, contact shadows. Not flat, not cel-shaded, not line art, not live-action photography.',
].join('\n');

const a = Assets.list(PID, 'character').find((x) => x.name === '林秀才');
if (!a) throw new Error('未找到林秀才角色资产');

Assets.update(a.id, {
  prompt: PROMPT,
  negative_prompt: NEG,
  prompt_locked: 1,
  prompt_used: '',
  status: 'pending',
  error: '',
});

const ctx = createToolRuntime({
  projectId: PID,
  jobId: 'manual-linxiucai-face-' + Date.now(),
  chapter: '',
  onProgress: () => {},
  isAborted: () => false,
});

try {
  const out = await runTool(ctx, 'generate_asset_image', {
    asset_id: a.id,
    ratio: '16:9',
    resolution: '1K',
  });
  const fresh = Assets.get(a.id);
  Assets.update(a.id, {
    prompt: PROMPT,
    prompt_used: PROMPT,
    negative_prompt: NEG,
    prompt_locked: 1,
    status: 'done',
    error: '',
  });
  console.log(out);
  console.log(JSON.stringify({ image_path: fresh.image_path, negativePromptLength: NEG.length, promptLength: PROMPT.length }));
} catch (e) {
  Assets.update(a.id, { prompt: PROMPT, prompt_used: '', prompt_locked: 1, status: 'pending', error: e.message });
  throw e;
}
