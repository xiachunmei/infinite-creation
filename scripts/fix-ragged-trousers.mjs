// 破粗布裤：从现代牛仔裤改回宋代穷人粗麻布裤，文生图重出，保持锁定。
import { Assets } from '../lib/core/index.js';
import { createToolRuntime, runTool } from '../lib/agent/tools.js';

const PID = process.argv[2] || '1b951fb2-062e-4d82-856e-bc20ecacd670';

const NEG = [
  'blurry', 'low quality', 'pixelated', 'distorted', 'watermark', 'oversaturated', 'artificial', 'plastic-looking',
  'people', 'hands', 'legs', 'person wearing trousers', 'mannequin', 'hanger', 'scene background', 'floor', 'extra garments',
  // 西式裤装结构 —— 重点封死
  'modern zipper', 'zipper fly', 'button fly', 'metal buttons', 'rivets', 'belt loops', 'waistband loops',
  'sewn-on waistband', 'jeans', 'denim', 'denim patch', 'indigo denim', 'blue jeans contrast patch',
  'slant pockets', 'slash pockets', 'front pockets', 'back pockets', 'patch pockets', 'welt pockets', 'cargo pockets',
  'western tailoring', 'flat-front chinos', 'cargo pants', 'khakis', 'jodhpurs', 'breeches', 'trouser suit',
  'contrast stitching', 'golden thread stitching', 'neon thread', 'machine-perfect stitching', 'double-stitched seams',
  'synthetic fabric', 'polyester', 'nylon', 'shiny fabric', 'leather patch', 'brand label', 'logo', 'text',
].join(', ');

const PROMPT = [
  'Flat-lay prop plate of ONE pair of worn coarse hemp-cloth trousers, a Northern Song Chinese rural poor farmer work garment, laid open and spread flat on a pure white seamless background, top-down front view, 1:1 square composition, prop centered with clean empty margins. No people, no hands.',
  '',
  'SUBJECT (historical cut, hard): hand-woven undyed greyish-brown HEMP and rough cotton cloth, matte and coarse, clearly visible thick slubby plain weave and irregular hand-spun threads, sun-faded unevenly at the thighs and seat, gentle wrinkle memory. TRADITIONAL CUT: wide straight legs with generous cloth, a high waist folded over and held by a wrapped CLOTH SASH made of a wide flat strip of the same coarse fabric tied in a simple knot at the front; the cloth itself folds over at the waist. Absolutely NO sewn-on waistband, NO belt loops, NO zipper, NO button fly, NO metal hardware, NO rivets. The crotch closes with a simple overlapping cloth flap. NO pockets of any kind: no slash pockets, no patch pockets, no back pockets.',
  '',
  'DAMAGE (hand-sewn rustic repair, hard): each knee carries a rough rectangular patch cut from a scrap of matching undyed coarse hemp cloth, the SAME grey-brown oatmeal tone as the trousers, never indigo and never denim, sewn on with large uneven hand stitches in natural undyed thread, visible puckering and a few frayed thread ends. The crotch seam has split open in a vertical tear about one palm long, edges raw, curled and rolled outward with loose hand-spun threads sticking up. Trouser hems are raw and slightly frayed, no neat turned hem and no contrast topstitching.',
  '',
  'Lighting: soft diffused warm sunlight, gentle shadows inside the folds. Style: semi-realistic 3D CGI anime illustration, premium 3D AI-manhua background look with soft dimensional shading, warm earthy palette of oatmeal, grey-brown and undyed flax, dusty rustic mood, rich tactile material texture, subtle depth of field.',
  '',
  '[PROJECT SPECIFIC v1]',
  'SONG PROP (hard): historically plausible Northern Song Chinese rural or market-town object only. Plain wood, bamboo, coarse cloth, rough ceramic, iron, bronze and paper; no post-Song objects, no modern packaging, no plastic, no zippers, no Japanese/Korean/Western forms. No people, no hands.',
  'NO denim, NO jeans, NO blue indigo patches, NO belt loops, NO pockets, NO metal hardware. The patches are the same undyed hemp colour as the garment.',
  '',
  '[FINAL ASSET RULES v1]',
  'HISTORICAL STYLE (hard): Song dynasty (960–1279) only. Wardrobe, hairstyles, architecture, props, social details and palette must be Song Chinese rural/market-town appropriate — celadon grey, rice white, ochre, ink green, pale lotus pink. No other dynasty, no modern elements.',
  'RENDER (hard): photorealistic 3D CGI, physically grounded PBR materials, subsurface scattering on skin, real woven fabric with natural folds, tactile wood/mud/metal surfaces, warm golden-hour diffused light, soft volumetric haze, cinematic depth of field, contact shadows. Not flat, not cel-shaded, not line art, not live-action photography.',
  'EMPTY PLATE (hard): no humans, figures, silhouettes, hands, faces, human shadows, mannequins or statues resembling people anywhere in the frame. Environment/prop only.',
].join('\n');

const a = Assets.list(PID, 'prop').find((x) => x.name === '破粗布裤');
if (!a) throw new Error('未找到破粗布裤道具资产');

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
  jobId: 'manual-ragged-trousers-' + Date.now(),
  chapter: '',
  onProgress: () => {},
  isAborted: () => false,
});

try {
  const out = await runTool(ctx, 'generate_asset_image', {
    asset_id: a.id,
    ratio: '1:1',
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
