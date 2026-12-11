// 用历史里最自然的林诗音图做图生图参考，保留真实脸，只改宋制发型/服装。
// 写完恢复最终正向提示词与强负面词，保持锁定。
import { Assets } from '../lib/core/index.js';
import { createToolRuntime, runTool } from '../lib/agent/tools.js';

const PID = process.argv[2] || '1b951fb2-062e-4d82-856e-bc20ecacd670';
const REF = 'assets/characters/林诗音_0ace3612.png';

const NEG = [
  'idol face', 'kpop face', 'chinese influencer face', 'korean drama face', 'celebrity face', 'AI beauty face',
  'beauty filter', 'glass skin', 'airbrushed skin', 'plastic skin', 'perfectly smooth porcelain skin', 'flawless skin',
  'perfectly symmetrical face', 'huge doll eyes', 'anime eyes', 'oversized eyes', 'small V-shaped jaw', 'celebrity V jaw',
  'wide flowing sleeves', 'Tang wide sleeves', 'bell sleeves', 'fluffy skirt', 'ball gown skirt', 'modern costume skirt',
  'standing mandarin collar', 'frog buttons', 'pankou', 'metal hooks', 'zippers', 'center placket',
  'qipao', 'cheongsam', 'Ming style', 'Qing style', 'modern fashion', 'Hanfu photo shoot', 'stage costume',
  'high saturation', 'glossy fabric', 'heavy makeup', 'red lips', 'glitter', 'text', 'watermark', 'logo',
  'extra people', 'different identities', 'deformed hands', 'extra fingers',
].join(', ');

const EDIT_PROMPT = [
  'Use the reference image ONLY to preserve this woman’s exact face, facial proportions, eye shape, nose, mouth, natural skin texture and identity. She must remain the same person in every view.',
  'Change ONLY the hairstyle and clothing. Put her hair into a low Song-dynasty chignon secured by one simple pale jade hairpin, with a few natural loose strands at the temples; no long loose hair.',
  'Dress her in a pale jade-green Northern Song cross-collar ru top with a clear Y-shaped jiaoling youren overlap and narrow straight sleeves ending at the wrist; white inner collar visible at the throat; long rice-white fine-pleated baidie skirt; plain cloth shoes; matte woven fabric.',
  'Absolutely no standing collar, no frog buttons, no center-front buttons, no modern Hanfu costume, no wide Tang sleeves, no fluffy skirt.',
  'Keep the same 16:9 character-sheet composition: left chest-up portrait and right full-body front, side and back views; all views show the same natural, non-idol face and the same Song outfit. Photorealistic 3D CGI, natural skin, warm light, no beauty filter.',
].join(' ');

const a = Assets.list(PID, 'character').find((x) => x.name === '林诗音');
if (!a) throw new Error('未找到林诗音角色资产');
const finalPrompt = String(a.prompt || '');
Assets.update(a.id, { prompt: EDIT_PROMPT, negative_prompt: NEG, prompt_locked: 1, prompt_used: '', status: 'pending', error: '' });

const ctx = createToolRuntime({
  projectId: PID,
  jobId: 'manual-linshiyin-' + Date.now(),
  chapter: '',
  onProgress: () => {},
  isAborted: () => false,
});

try {
  const out = await runTool(ctx, 'edit_asset_image', {
    asset_id: a.id,
    reference_image_path: REF,
    ratio: '16:9',
    resolution: '1K',
  });
  const fresh = Assets.get(a.id);
  Assets.update(a.id, {
    prompt: finalPrompt,
    prompt_used: finalPrompt,
    negative_prompt: NEG,
    prompt_locked: 1,
    status: 'done',
    error: '',
  });
  console.log(out);
  console.log(JSON.stringify({ image_path: fresh.image_path, negativePromptLength: NEG.length, restoredPromptLength: finalPrompt.length }));
} catch (e) {
  Assets.update(a.id, { prompt: finalPrompt, prompt_used: '', prompt_locked: 1, status: 'pending', error: e.message });
  throw e;
}
