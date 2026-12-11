import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Chapters, Shots, withWriteContext } from '../lib/core/index.js';

const APPLY = process.argv.includes('--apply');
const OUTDATED = '__OUTDATED__';
const CHAPTER = '第一章：墙头掉下个林妹妹';

const ART = 'Art style: Chinese ancient rural historical comedy, warm earthy palette, premium 3D AI-manhua painterly background with soft dimensional shading, semi-realistic 3D CGI anime cel-shading, soft diffused dawn light, volumetric light, crisp texture detail on rammed earth and rough cotton, subtle depth of field. ';
const SONG = ' [SONG VISUAL v1] SONG DYNASTY VISUAL CONTRACT: Song-dynasty (960–1279) rural and market-town life. Muted low-saturation Song palette — celadon grey, rice white, ochre, ink green, pale lotus pink. Song-style wardrobe: women in straight-collar duijin beizi jacket with pleated baidie skirt, men in round-collar robes or zhidui, plain practical cloth for commoners. Song wooden vernacular architecture, bamboo fences, lattice windows, tiled eaves; props include tea-whisking bowls, rough porcelain, bamboo baskets, grain-drying racks, oil lamps. No other dynasty, no modern elements.';

const SCRIPT = `[场景1 | 后晌 | 李大丫家墙根]

出场：李大丫（墙根）；林诗音、林秀才（隔壁，画外声）。

李大丫蹲在自家土墙根，啃着半块硬窝头，就着凉水往下咽。隔壁院墙那头忽然传来动静。

林诗音（画外，细声细气）: 轻点，别摔了老爷的砚台。

窝头卡在嗓子眼。她把窝头往怀里一揣，耳朵贴上土墙。

林秀才（画外）: 诗音，水瓢呢？借邻居使使，咱家还没归置齐。

林诗音（画外）: 来了来了。

李大丫贴着墙听，眼睛发亮，咧嘴笑了。

[场景2 | 后晌 | 李大丫家墙头]

出场：李大丫（自家院里、墙外一侧）；林诗音（隔壁院子）。

李大丫扒着墙头踮脚张望。隔壁院子里，林诗音穿青衫，正弯腰搬木箱。

林诗音直起身回头找水瓢，一抬头正撞上扒墙头的李大丫。

李大丫脚底一滑，整个人从自家院里、墙外一侧压上土墙。她本就生得壮实，这一压，半堵土墙朝林家院子轰地塌了。

[场景3 | 后晌 | 塌了半截的墙根]

出场：李大丫（自家院里、墙外一侧）；林诗音（隔壁院子）。

李大丫在自家院里的土堆前直起身，灰头土脸，鼻子蹭破了皮。

林诗音站在塌墙那头，眼睛瞪圆，手里攥着木水瓢。

林诗音: 你……你是人吗？

李大丫: 俺、俺叫李大丫，住隔壁的。墙……墙俺赔！

林诗音往后退了半步，攥着水瓢，指节捏得发白。

林诗音: 你，你先把脸上的土擦擦。

她把水瓢伸过来，又缩了回去。李大丫盯着她，看直了眼。

[场景4 | 后晌 | 林家院门口]

出场：李大丫；林诗音；林秀才。

林秀才从堂屋里出来，边走边咳。

林秀才: 诗音，外头什么动静？

林诗音: 爹，没事，是隔壁的……把墙撞了。

林秀才: 好端端的墙，怎么撞的？

李大丫低头，脚指头在鞋里抠地。

李大丫: 俺扒墙头，没扒住，就……撞了。

林诗音噗嗤笑了一声，又立刻板起脸，把水瓢藏到身后，脸红到耳朵根。

林诗音: 爹，这人……力气怪大的。

林秀才又咳了两声，背着手打量李大丫。

林秀才: 力气大，也得赔墙。

李大丫拍胸脯，身上落下一层土。

李大丫: 赔！俺明天一早就来修！

林诗音没憋住，又笑了。

[场景5 | 傍晚 | 李大丫家屋里]

出场：李大丫。

李大丫回到屋里，还晕乎乎的。屋里一张破炕，一口铁锅，半缸米，墙上挂着爹娘的牌位。

李大丫对着牌位磕了个头。

李大丫: 爹，娘，隔壁搬来一户人家。那家有个姑娘，说话可好听了。

她说完自己先红了脸。她掏出压扁的窝头，啃了一口，嚼着笑了。

VO: 修墙，就能再看见她。这墙，俺巴不得天天塌一回。

（本章完）`;

const SHOT_UPDATES = {
  1: {
    scene_name: '场景1｜后晌·李大丫家墙根',
    visual: 'Li Daya crouches at the base of the intact earthen wall in her own shabby courtyard on screen-left, chewing a hard cornbread bun; the wall is whole, no gap. She presses her left ear to the wall and listens. On the far side, unseen, the Lin family speaks; their faces are not in frame.',
    dialogue: '林诗音: 轻点，别摔了老爷的砚台。\n林秀才: 诗音，水瓢呢？借邻居使使，咱家还没归置齐。\n林诗音: 来了来了。',
    narration: '',
    sub_shots: '0-2s: Li Daya crouches screen-left at the base of the intact wall, bites the hard bun, chewing; from beyond the wall a soft female voice speaks; her chewing stops. 2-4s: She tucks the bun into her robe and presses her ear to the wall; an older male voice calls from the far side. 4-6s: She keeps her ear glued to the wall, eyes widening, a slow grin spreading; the soft female voice answers.',
    duration: 6,
    video_prompt: ART + '__MINIMAX_H3_REF_1__ is Li Daya, __MINIMAX_H3_REF_2__ is the shared earthen-wall courtyard setting, __MINIMAX_H3_REF_3__ is the voice of Lin Shiyin, __MINIMAX_H3_REF_4__ is the voice of Lin Xiucai. Static medium-wide shot, late afternoon, from inside Li Daya\'s shabby thatched courtyard on screen-left; a whole, undamaged mud wall from __MINIMAX_H3_REF_2__ runs across picture centre, no gap, no rubble. Li Daya (matching __MINIMAX_H3_REF_1__) crouches at the wall base screen-left facing screen-right, biting a hard dry cornbread bun, jaw working; a clay water jug by her knee. She stops chewing, tucks the bun into her robe, leans in and presses her left ear flat against the wall, eyes widening. All three lines are heard THROUGH the wall from the neighbouring courtyard; Lin Shiyin and Lin Xiucai are never visible in this shot. Offscreen soft female voice from beyond the wall in 林诗音\'s voice from __MINIMAX_H3_REF_3__: 「轻点，别摔了老爷的砚台。」 Offscreen older male voice in 林秀才\'s voice from __MINIMAX_H3_REF_4__: 「诗音，水瓢呢？借邻居使使，咱家还没归置齐。」 Offscreen soft female voice again in 林诗音\'s voice from __MINIMAX_H3_REF_3__: 「来了来了。」 Li Daya\'s face breaks into a delighted grin, her fingers gripping the mud wall. Warm dust drifts in low light, thatch and hanging corn cobs stir; camera locked off. Keep Li Daya\'s face, hairstyle and garment exactly as in __MINIMAX_H3_REF_1__; consistent 3D semi-realistic Chinese manhua render, warm golden-hour light, soft volumetric haze, stable anatomy and hands; no on-screen text, no subtitles, no watermark, no logo. Wall stays intact throughout this shot.' + SONG,
  },
  2: {
    scene_name: '场景2｜后晌·李大丫家墙头',
    visual: 'Li Daya stands on her own courtyard side of the intact adobe wall at screen-centre, tiptoeing with both hands on the wall cap and peeking over into the Lin courtyard; on the far side, Lin Shiyin in a pale jade top bends to lift a wooden crate, then straightens and turns toward the sound.',
    dialogue: '',
    narration: '',
    sub_shots: '0-1.5s: Li Daya plants her feet on her own courtyard dirt, hooks both hands on the wall cap at screen-centre, tiptoes and drags her chest up until her eyes clear the rim, peeking screen-right. 1.5-3s: On the far side, Lin Shiyin bends over a wooden crate, grips its edges and lifts it; she straightens, brushes her sleeve. 3-4.5s: Lin Shiyin turns toward the wall and looks up; their eyes meet; Li Daya freezes, fingers tightening on the cap.',
    duration: 4.5,
    video_prompt: ART + '__MINIMAX_H3_REF_1__ is Li Daya, __MINIMAX_H3_REF_2__ is Lin Shiyin, __MINIMAX_H3_REF_3__ is the shared earthen-wall courtyard setting. Static low-angle shot from Li Daya\'s own courtyard side looking up along the intact wall from __MINIMAX_H3_REF_3__; no gap, no rubble. Li Daya (matching __MINIMAX_H3_REF_1__) plants her feet on her own courtyard dirt, hooks both hands on the mud cap, toes lifted, and hauls her chest above the rim at screen-centre to peek over toward screen-right; her eyes go wide. On the far side, Lin Shiyin (matching __MINIMAX_H3_REF_2__) bends over a heavy wooden crate, grips both edges, straightens with the crate held against her hip, and brushes dust from her sleeve. She turns toward the wall and looks up; her eyes meet Li Daya\'s; Li Daya freezes, fingers gripping the crumbling mud cap. Nobody speaks. Golden side light, dust motes in the air; camera locked off. Keep faces, hair and garments exactly as in the references; 3D semi-realistic Chinese manhua render, warm volumetric haze, stable anatomy and hands; no on-screen text, no subtitles, no watermark, no logo. Wall stays intact through this shot.' + SONG,
  },
  3: {
    scene_name: '场景2｜后晌·李大丫家墙头',
    visual: 'Li Daya stands on her own courtyard side of the wall at screen-centre, both palms and chest pressed against the outside face of the intact earthen wall; the wall bulges, cracks and collapses away from her toward the Lin courtyard. On the far side, Lin Shiyin beside a wooden crate recoils as dust bursts through the gap.',
    dialogue: '',
    narration: '',
    sub_shots: '0-1.4s: Li Daya plants both feet on the dirt in her own courtyard, slaps both palms flat against the outside face of the intact wall at screen-centre, then drives her chest and sturdy torso into it. 1.4-2.9s: The wall face bulges under her weight, cracks spiderweb outward from her palms and loose earth crumbles at her feet; she keeps pressing with shoulder and hip behind the push. 2.9-4.5s: The wall gives way and collapses away from her toward the Lin courtyard in a burst of yellow-grey dust and mud chunks; Li Daya stumbles half a step forward on her own courtyard ground and catches herself with one hand, while Lin Shiyin recoils on the far side through the opening.',
    duration: 4.5,
    video_prompt: ART + '__MINIMAX_H3_REF_1__ is Li Daya, __MINIMAX_H3_REF_2__ is Lin Shiyin, __MINIMAX_H3_REF_3__ is the shared earthen-wall courtyard setting. Handheld medium shot from Li Daya\'s own shabby courtyard side, camera facing the outside face of the intact mud wall from __MINIMAX_H3_REF_3__; the wall runs screen-left to screen-right, with Lin Shiyin\'s courtyard beyond it. Li Daya (matching __MINIMAX_H3_REF_1__) plants both feet on the dirt on the near side, slaps both palms flat against the outside wall face at screen-centre, then drives her chest, shoulder and sturdy hip into the wall; her whole weight presses from outside toward the far side. The mud face bulges under her push, cracks spiderweb outward from her palms, and loose earth falls at her feet. She keeps pressing, one knee bending into the effort; with a heavy crack the wall gives way and collapses away from her toward the Lin courtyard, throwing up a dense burst of yellow-grey dust and mud chunks. Li Daya stumbles only half a step forward on her own courtyard ground and catches herself with one hand, still standing on the near side throughout. Through the opening at screen-right, Lin Shiyin (matching __MINIMAX_H3_REF_2__) recoils beside a wooden crate, one hand flying to her chest, the other braced on the crate, eyes wide. Real-time collapse, no slow motion, solid heavy thud. Straw and dust hang in the air; camera jolts with the impact and steadies. Keep faces, hair and garments exactly as in the references; 3D semi-realistic Chinese manhua render, warm side light, volumetric dust, stable anatomy and hands; no on-screen text, no subtitles, no watermark, no logo.' + SONG,
  },
};

function backup() {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const dir = path.join('data', 'backups', 'ch1-novel-alignment-' + stamp);
  fs.mkdirSync(dir, { recursive: true });
  const bdb = new DatabaseSync('data/ic.db');
  bdb.exec(`VACUUM INTO '${path.join(dir, 'ic.db').replace(/'/g, "''")}'`);
  bdb.close();
  return dir;
}

const log = [];
if (APPLY) log.push('BACKUP ' + backup());

const db = new DatabaseSync('data/ic.db', { readOnly: true });
const ch = db.prepare("SELECT id FROM chapters WHERE project_id LIKE '1b951fb2%' AND title=?").get(CHAPTER);
const shots = db.prepare("SELECT id,idx FROM shots WHERE project_id LIKE '1b951fb2%' AND chapter=? AND idx<=3 ORDER BY idx").all(CHAPTER);
const assetId = (name) => db.prepare("SELECT id FROM assets WHERE project_id LIKE '1b951fb2%' AND name=? ORDER BY created_at LIMIT 1").get(name)?.id || '';
const liDayaId = assetId('李大丫');
const linShiyinId = assetId('林诗音');
const linShiyinVoiceId = assetId('林诗音音色');
const linXiucaiVoiceId = assetId('林秀才音色');
db.close();

if (APPLY && ch) withWriteContext('fix-ch1-novel-alignment', () => Chapters.update(ch.id, { script: SCRIPT }));
log.push(`chapter updated: ${!!ch}`);

for (const s of shots) {
  const base = SHOT_UPDATES[s.idx];
  if (!base) continue;
  const u = { ...base };
  if (s.idx === 1) {
    if (!liDayaId || !linShiyinVoiceId || !linXiucaiVoiceId) throw new Error('缺少李大丫/林诗音音色/林秀才音色资产，拒绝写入空引用');
    // 画外说话人只提交音色，不提交人物脸图；H3 容易把第一张人物图当成画面主体。
    u.character_ids = [liDayaId];
    u.audio_ids = [linShiyinVoiceId, linXiucaiVoiceId];
  }
  if (s.idx === 2 || s.idx === 3) {
    if (!liDayaId || !linShiyinId) throw new Error('缺少李大丫/林诗音人物资产，拒绝写入空引用');
    // REF_1 必须是李大丫：H3 会把第一张人物图当成主体。
    u.character_ids = [liDayaId, linShiyinId];
  }
  log.push(`shot idx=${s.idx}: ${Object.keys(u).join(',')}`);
  if (APPLY) withWriteContext('fix-ch1-novel-alignment', () => Shots.update(s.id, { ...u, video_prompt_used: OUTDATED }));
}
if (APPLY) {
  const wdb = new DatabaseSync('data/ic.db');
  const mark = wdb.prepare('UPDATE shots SET video_prompt_used=? WHERE id=?');
  for (const s of shots) mark.run(OUTDATED, s.id);
  wdb.close();
  log.push(`dirty marked: ${shots.length}`);
}
console.log(log.join('\n'));
console.log((APPLY ? 'APPLY' : 'DRY-RUN') + ` chapter=${!!ch} shots=${shots.length}`);
