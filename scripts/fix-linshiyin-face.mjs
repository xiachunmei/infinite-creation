// 林诗音脸部大改：彻底重写为「普通人、非网红」具体面部特征，文生图重出，不用旧网红脸做参考。
// 保持 prompt_locked=1，写完即为权威提示词。
import { Assets } from '../lib/core/index.js';
import { createToolRuntime, runTool } from '../lib/agent/tools.js';

const PID = process.argv[2] || '1b951fb2-062e-4d82-856e-bc20ecacd670';

const NEG = [
  // 网红/偶像脸 —— 重点加强
  'idol face', 'kpop face', 'chinese influencer face', 'korean drama face', 'celebrity face', 'AI beauty face',
  'beauty influencer face', 'plastic surgery face', 'botox face', 'filler face', 'face with cosmetic enhancement',
  'beauty filter', 'glass skin', 'airbrushed skin', 'plastic skin', 'perfectly smooth porcelain skin', 'flawless skin',
  'poreless skin', 'no pores', 'glowing skin', 'smooth skin', 'glossy skin', 'perfectly symmetrical face', 'perfect symmetry',
  'huge doll eyes', 'anime eyes', 'oversized eyes', 'big round eyes', 'large eyes', 'oversized irises',
  'double eyelid', 'double eyelid crease', 'long curled lashes', 'false lashes', 'eyeliner', 'heavy eye makeup',
  'small V-shaped jaw', 'celebrity V jaw', 'small pointed chin', 'pointed chin', 'heart-shaped face', 'delicate small jaw',
  'high sharp nose bridge', 'high nose bridge', 'slender pointed nose', 'small delicate nose',
  'pale white skin', 'fair skin', 'fair flawless skin', 'red lips', 'lipstick', 'pouty cupid bow lips',
  'makeup', 'photoshopped', 'airbrushed', 'camera smile', 'posed face', 'salon brows', 'perfectly shaped brows',
  // 服装/朝代 —— 沿用
  'wide flowing sleeves', 'Tang wide sleeves', 'bell sleeves', 'fluffy skirt', 'ball gown skirt', 'modern costume skirt',
  'standing mandarin collar', 'frog buttons', 'pankou', 'metal hooks', 'zippers', 'center placket',
  'qipao', 'cheongsam', 'Ming style', 'Qing style', 'modern fashion', 'Hanfu photo shoot', 'stage costume',
  'high saturation', 'glossy fabric', 'glitter', 'text', 'watermark', 'logo',
  'extra people', 'different identities', 'deformed hands', 'extra fingers',
  'Korean drama hairstyle', 'modern hairstyle', 'smooth glossy hair', 'over-smooth glossy hair',
  'two side buns', 'double side buns', 'maid buns', 'cartoon buns', 'anime hair buns',
  'horizontal hairpin through bun', 'horizontal hair stick',
].join(', ');

const PROMPT = [
  '16:9 character sheet on a warm cream background. Left third: chest-up three-quarter portrait of Lin Shiyin, an ordinary life-worn young woman from a Northern Song scholar household, the tender love interest of a slow-burn GL sweet romance.',
  '',
  'FACE (HARD - ANTI-IDOL ORDINARY FACE, highest priority): a plain, life-worn young Northern Song country-born woman, explicitly NOT a beauty, NOT an idol, NOT an influencer, NOT a celebrity. Face shape: broad square-soft oval with a WIDE FLAT JAW and a short blunt squared-off chin, strong visible jaw angles, absolutely NO pointed V jaw, NO heart-shaped face, NO small delicate jaw. Obvious facial asymmetry: left brow slightly higher than right, left eye slightly larger, right cheek slightly fuller, nose slightly off-centre. Skin: warm yellowish-tan, NOT pale or white, visibly uneven tone with faint sun spots and a small faint old scar on one cheek, enlarged pores clearly visible on nose and cheeks, slight dryness and flaking, faint under-eye darkness, no glow whatsoever. Eyes: small narrow MONOLID or inner-fold eyes, slightly drooping outer corners, uneven eye openings, normal-size dark brown irises (NOT oversized, NOT doll-like), a tired but steady gaze; no double eyelid crease, no eyeliner, no false lashes, no long curled lashes. Nose: LOW flat nose bridge, BROAD rounded bulbous nose tip, wide nostrils, NOT a high sharp slender nose. Mouth: medium-wide lips with an uneven outline, slightly chapped, natural muted lip colour, NOT a small pouty cupid-bow mouth, no lipstick. Brows: short, sparse, slightly uneven and untidy, NOT perfectly shaped salon brows. Expression: reserved, no camera smile, no posing, a faint guarded half-smile at most. She must look like an ordinary hardworking village girl who has seen sun and wind, distinctive and believable, never conventionally pretty, never airbrushed. Bookish quiet warmth and stubborn inner strength come through restrained acting, NOT through beauty.',
  '',
  'BUILD: slender and graceful, noticeably shorter and smaller-framed than Li Daya, with narrow shoulders and fine hands. A quiet, steady counterpart to Li Daya towering broad frame; small but not fragile, gentle but not weak, never childlike.',
  '',
  'HAIR (Song scholar-daughter low wrapped chignon, HARD): slightly off-centre part, hair swept back into ONE LOW FLAT CHIGNON at the nape, tightly wrapped once with a narrow dark teal cloth band, one short braid coiled around the base, one plain pale jade pin inserted VERTICALLY through the chignon. A few loose strands at the temples and nape, natural uneven strands. Distinct from Li Daya high braided bun. NO two side buns, NO double loops, NO maid hairstyle, NO cartoon buns, NO horizontal hair stick, NO centre-part salon hair, NO modern hairstyle, NO shiny metal ornaments.',
  '',
  'WARDROBE: pale jade-green Song-style cross-collar ru top, a clear Y-shaped jiaoling youren overlap crossing at the chest, inner white collar visible at the throat, fastened ONLY by a fabric waist sash, with no center-front buttons of any kind; MODEST STRAIGHT SLEEVES only slightly wider than the forearm, ending at the wrist, with narrow cuffs and no dramatic drape; top extends just past the hip, modest and neat; layered over a rice-white inner top; long rice-white baidie pleated skirt with fine flat narrow pleats and restrained A-line volume, not a fluffy ball-gown skirt; plain cloth shoes; matte woven texture and natural wrinkles; no Tang wide sleeves, no stage-costume flow. Song scholar-family clothing only. Absolutely NO standing mandarin collar, NO frog buttons, NO metal hooks, NO zippers, NO center placket, NO qipao/cheongsam construction, no Ming-Qing style, no modern fashion, no revealing cut.',
  '',
  'Right two thirds: full-body front, side and back turnaround from head to toe, uncropped, relaxed A-pose with arms slightly away from the torso and slender hands at her sides. Side and back views must show the same single low flat wrapped chignon with the dark teal band and vertical jade pin; no side buns from any angle. Identical ordinary non-idol face, hairstyle, outfit and palette across the close-up and all turnaround views.',
  '',
  'Mood (GL sweet romance lead): quiet courage and restrained affection, a bookish young woman holding back a soft smile and a private promise. Warm, emotionally steady, not cold or aloof; the smaller but equally important half of the GL leads. No text, no watermark.',
  '',
  '[PROJECT SPECIFIC v1]',
  'SONG CHARACTER DESIGN (hard): wardrobe, hairstyle and accessories must be Northern Song Chinese and match social class; women in straight-collar duijin beizi with baidie/pleated skirt, plain cloth shoes, simple braids or low buns; men in round-collar robes or zhidui, scholar cap where appropriate, coarse practical cloth for commoners. Every character must have a unique role-specific face and silhouette; never reuse another character facial structure, never identical idol/influencer faces. Protagonist visual priority: Li Daya must read instantly as the towering, broad-shouldered, sun-worn heroine; Lin Shiyin as the plain, life-worn, quietly bookish scholarly daughter with a distinctive ordinary face; Lin Xiucai as the lean weathered poor scholar. No modern styling, no plastic airbrushed skin.',
  '',
  '[FINAL ASSET RULES v1]',
  'HISTORICAL STYLE (hard): Song dynasty (960-1279) only. Wardrobe, hairstyles, architecture, props, social details and palette must be Song Chinese rural/market-town appropriate: celadon grey, rice white, ochre, ink green, pale lotus pink. No other dynasty, no modern elements.',
  '',
  'FACE & PERFORMANCE (hard): unique role-appropriate East Asian face with varied bone structure, brows, eyes, nose, jaw and life-worn skin. No identical idol/influencer faces, no plastic or airbrushed skin. Natural restrained acting and eye contact, never lined-up camera-staring portrait poses. Hair and beards show natural strand variation and unevenness.',
  '',
  'RENDER (hard): photorealistic 3D CGI, physically grounded PBR materials, subsurface scattering on skin, real woven fabric with natural folds, tactile wood/mud/metal surfaces, warm golden-hour diffused light, soft volumetric haze, cinematic depth of field, contact shadows. Not flat, not cel-shaded, not line art, not live-action photography.',
  '',
  'FACE (GL FEMALE LEAD - HARD ANTI-IDOL): ordinary life-worn Northern Song village-born young woman, absolutely not an idol/influencer/celebrity. Broad square-soft oval face with a wide flat jaw, blunt squared chin, visible jaw angles, slight left-right asymmetry; low flat nose bridge with broad rounded bulbous tip and wide nostrils; small narrow monolid/inner-fold eyes with slightly drooping corners, normal-size dark brown irises; medium uneven slightly chapped lips; short sparse uneven brows. Warm yellowish-tan uneven skin with clearly visible pores, faint sun spots, a small old scar, faint under-eye darkness, dry patches. No pointed V jaw, no high sharp nose, no big doll eyes, no double eyelids, no fair flawless skin, no glass skin, no makeup, no lipstick, no beauty filter, no plastic symmetry. Distinctive ordinary face, quiet bookish warmth, stubborn restraint.',
  '',
  'HAIR (Song scholar-daughter low wrapped chignon, hard): slightly off-centre part, hair swept back into ONE LOW FLAT CHIGNON at the nape, tightly wrapped once with a narrow dark teal cloth band, one short braid coiled around the base, and one plain pale jade pin inserted VERTICALLY through the chignon. A few loose strands at the temples and nape, natural uneven strands. Distinct from Li Daya high braided bun. NO two side buns, NO double loops, NO maid hairstyle, NO cartoon buns, NO horizontal hair stick, NO centre-part salon hair, NO modern hairstyle.',
  '',
  'Mood (GL sweet romance lead): quiet courage and restrained affection, the smaller but equally important half of the GL leads. Warm, bookish, emotionally steady, not cold or aloof. No text, no watermark.',
].join('\n');

const a = Assets.list(PID, 'character').find((x) => x.name === '林诗音');
if (!a) throw new Error('未找到林诗音角色资产');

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
  jobId: 'manual-linshiyin-face-' + Date.now(),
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
