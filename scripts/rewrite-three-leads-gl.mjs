// 重写三位主角的定稿提示词（GL 甜宠向），保留项目规则块，锁定并清图重跑。
// 用法: node scripts/rewrite-three-leads-gl.mjs <projectId> [--apply]

import { getDb, Assets } from '../lib/core/index.js';

const BODIES = {
  '李大丫': [
    '16:9 character sheet on a warm cream background. Left third: chest-up three-quarter portrait of Li Daya, a 19-year-old Northern Song farm girl and the gentle protector of a slow-burn GL sweet romance.',
    'FACE: broad round sun-warmed honest face, tanned ruddy skin with visible pores and faint freckles, straight thick dark brows, large deep-brown eyes with a soft protective warmth, wide flat nose, full chapped lips. Absolutely no delicate idol face, no narrow celebrity jaw, no airbrushed skin.',
    'BUILD: towering and massive — a full head taller than ordinary men, shoulders nearly twice the width of an average woman’s, arms as thick as an adult man’s forearm, huge hands with prominent knuckles and thick calluses, sturdy legs. Powerful but never monstrous; her strength reads as warm, steady and safe.',
    'HAIR: two coarse thick black braids falling over her shoulders, natural flyaways and uneven strands, no sleek uniform wig.',
    'WARDROBE: coarse hand-woven indigo cross-collar short beizi over a rough inner tunic, knee-length pleated work skirt over dark trousers, faded cloth sash, cloth leg wraps, worn straw sandals, a few honest mending patches. Song rural clothing only; no leather armor, no silk, no martial costume, no modern elements.',
    'Right two thirds: full-body front, side and back turnaround from head to toe, uncropped, relaxed A-pose with arms slightly away from the torso and big open calloused hands at her sides. Identical face, braids, outfit and palette across the close-up and all turnaround views.',
    'Mood: quiet devotion and protective warmth — the towering village girl who would shelter the one she loves with her whole body. No text, no watermark.',
  ].join('\n'),
  '林诗音': [
    '16:9 character sheet on a warm cream background. Left third: chest-up three-quarter portrait of Lin Shiyin, a refined Northern Song scholarly daughter and the tender love interest of a slow-burn GL sweet romance.',
    'FACE: distinct oval face with a soft jaw, warm ivory skin with natural texture and faint under-eye warmth, slender straight brows, gentle almond eyes with a slightly lowered gaze, slim nose, small softly coloured mouth. Delicate but human, never an identical influencer/idol face, never cold or porcelain-perfect.',
    'BUILD: slender and graceful, noticeably shorter and smaller-framed than Li Daya, with narrow shoulders and fine hands; quiet scholarly poise rather than frailty.',
    'HAIR: a low chignon secured by one simple pale jade hairpin, a few loose strands at the temples, natural strand variation, no modern hairstyle.',
    'WARDROBE: pale jade-green straight-collar duijin beizi over a rice-white inner top, long rice-white baidie pleated skirt, soft cloth sash, plain cloth shoes, subtle woven texture and natural wrinkles. Song scholar-family clothing only; no silk glamour gown, no modern fashion, no revealing cut.',
    'Right two thirds: full-body front, side and back turnaround from head to toe, uncropped, relaxed A-pose with arms slightly away from the torso and slender hands at her sides. Identical face, hairstyle, outfit and palette across the close-up and all turnaround views.',
    'Mood: restrained sweetness and quiet courage — a warm, bookish young woman whose small gestures carry deep affection. No text, no watermark.',
  ].join('\n'),
  '林秀才': [
    '16:9 character sheet on a warm cream background. Left third: chest-up three-quarter portrait of Lin Xiucai, a poor Northern Song village scholar and fatherly supporting character in a GL sweet romance.',
    'FACE: long narrow weathered face, high cheekbones, deep nasolabial lines, patient tired eyes with faint warmth, thin sparse moustache and short goatee, slightly stooped posture, ink-stained fingertips. Distinguished by age and scholarship, never a handsome idol face or a villainous sharp face.',
    'BUILD: lean, medium height, slightly stooped shoulders, thin hands and wrists; quietly dignified rather than imposing.',
    'HAIR: a plain dark grey-blue scholar’s cap over a low gathered knot, a few grey strands at the temples, natural uneven hairline.',
    'WARDROBE: faded but neat grey-blue round-collar zhidui robe with fine cotton texture and soft wrinkles at the elbows, a worn dark beizi over-robe, simple cloth belt, black cloth shoes. Song scholar clothing only; no silk, no official court robe, no modern elements.',
    'Right two thirds: full-body front, side and back turnaround from head to toe, uncropped, relaxed A-pose with arms slightly away from the torso and long ink-stained fingers at his sides. Identical face, cap, outfit and palette across the close-up and all turnaround views.',
    'Mood: gentle exhaustion, quiet pride and benevolent concern — the scholar father who notices everything and says little. No text, no watermark.',
  ].join('\n'),
};

const DESCRIPTIONS = {
  '李大丫': '19-year-old Northern Song farm girl and GL sweet-romance gentle protector. Towering, massively broad-shouldered, a full head taller than ordinary men, with huge calloused hands, a broad sun-warmed honest face, two thick braids, and coarse patched indigo Song work clothes.',
  '林诗音': 'Refined Northern Song scholarly daughter and GL sweet-romance love interest. Slender, graceful, warmly bookish, with an oval face, gentle lowered almond eyes, a low chignon with one jade pin, and a pale jade duijin beizi over a rice-white baidie skirt.',
  '林秀才': 'Poor Northern Song village scholar and fatherly supporting character. Lean, slightly stooped, weathered long face with sparse moustache and short goatee, plain scholar cap, faded but neat grey-blue Song zhidui robe, ink-stained fingers.',
};

const [pid, ...rest] = process.argv.slice(2);
const apply = rest.includes('--apply');
if (!pid) {
  console.error('用法: node scripts/rewrite-three-leads-gl.mjs <projectId> [--apply]');
  process.exit(1);
}
const db = getDb();
const plans = [];
for (const [name, body] of Object.entries(BODIES)) {
  const a = db.prepare('SELECT * FROM assets WHERE project_id=? AND name=?').get(pid, name);
  if (!a) throw new Error('未找到角色：' + name);
  const old = String(a.prompt || '');
  const i = old.indexOf('[PROJECT SPECIFIC v1]');
  const tail = i >= 0 ? old.slice(i) : '';
  const next = body + (tail ? '\n\n' + tail : '');
  plans.push([a.id, {
    description: DESCRIPTIONS[name],
    prompt: next,
    prompt_locked: 1,
    prompt_used: '',
    image_path: '',
    status: 'pending',
    error: '',
  }, old.length, next.length]);
}
const mode = apply ? '已执行' : '[预览]';
for (const [id, p, a, b] of plans) console.log(`${mode} ${p.description.slice(0, 18)}… ${a} → ${b}`);
if (!apply) {
  console.log('预览未写库。确认后加 --apply。');
} else {
  for (const [id, patch] of plans) Assets.update(id, patch);
  const after = db.prepare('SELECT name,prompt,prompt_locked,image_path,status FROM assets WHERE project_id=? AND name IN (?,?,?)').all(pid, ...Object.keys(BODIES));
  console.log(JSON.stringify(after.map((a) => ({ name: a.name, locked: a.prompt_locked, imagePath: a.image_path, status: a.status, len: String(a.prompt || '').length })), null, 2));
}
