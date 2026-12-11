// 重写三个核心角色素材（李大丫 / 林秀才 / 林诗音）：
// 针对实测问题：
//   1) 李大丫武侠护肩造型与"农家女"设定冲突、网红精致脸、未体现高大魁梧；
//   3) 三人网红脸同质化、缺生活质感。
// 保留原 prompt 末尾的规则块（质感规则 / 宋代视觉 / 风格锚），只重写人物描述部分。
// 这三个是 prompt_locked 手写素材，用户显式要求改，故强制覆盖。
// 注意：db.js 初始化时会把「done 且有图且 prompt_used 为空」的行回填 prompt_used=prompt，
// 仅清 prompt_used 无法触发重做，故用 --regen 清 image_path + status=pending 强制重出。
// 用法: node scripts/rewrite-three-characters.mjs <projectId> [--apply] [--regen]

import { Projects, Assets } from '../lib/core/index.js';

const DADI_ZH = `宋代十九岁北方农家女李大丫，GL文大女主。身高两米，极其高大魁梧，双开门宽肩，手臂粗壮有力（肌肉结实、青筋微凸），一双骨节分明、粗糙巨大的手掌，指节有劳作留下的厚茧。脸庞圆润带婴儿肥，肤色是日晒后的健康小麦色，两颊有淡淡的晒红，神情憨厚朴实、眼神清澈直率，带着乡下姑娘的淳朴与倔强——不要精致绝美的偶像脸，不要网红锥子脸，不要冷艳。发型：乌黑浓密的头发用一条褪色红布条随意扎成高马尾，额前有几缕被汗打湿的碎发。服装：粗布交领右衽短褐，靛蓝或土布本色，布料粗糙有磨损与补丁，袖口挽起露出晒痕和小臂，腰间系一条旧布带，深灰布裤，小腿绑粗布绑腿，黑布鞋。绝对不要武侠护肩、皮甲、华丽丝绸。`;
const DADI_EN = `19-year-old Northern Song rural farm girl, towering 2-meter-tall Amazonian frame with extremely broad shoulders, powerfully built arms with subtle veins, huge rough hands with calloused knuckles from farm work. Round full cheeks with baby fat, healthy sun-warmed wheat-toned skin with faint sunburn on cheeks, honest simple expression, clear straightforward eyes — rustic and genuine, NOT a polished idol face, no V-line jaw, no cold glamour. Black thick hair tied casually in a high ponytail with a faded red cloth strip, a few sweat-dampened strands at the forehead. Wearing coarse handwoven indigo cross-collar short jacket with visible wear and patches, sleeves rolled up to show sun-tanned forearms, old cloth belt, dark grey trousers, rough cloth leg wraps, black cloth shoes. NO leather shoulder armor, NO martial costume, NO silk.`;
const DADI_DESC = '19-year-old Northern Song rural farm girl, extremely tall (2m) and powerfully built with broad shoulders, huge calloused hands. Round honest face with sun-warmed skin and faint sunburn, genuine rustic expression — not an idol face. Wearing coarse indigo cross-collar short jacket with patches, sleeves rolled up, old cloth belt, dark trousers, cloth leg wraps, black cloth shoes. No armor, no silk.';

const XIUCAI_ZH = `宋代五十多岁秀才林秀才。身形清瘦，背脊挺直但微有佝偻。长形脸，肤色蜡黄带风霜，额头有细纹，留着修剪整齐的灰白山羊胡，眼神清明但带着岁月磨出的温和与疲惫。头发花白束顶，戴一顶深灰蓝色的文人方巾（东坡巾），无刘海。穿洗得微微发白但整洁的灰蓝色交领右衽长袍，腰间旧布带，外罩一件深色半旧布褙子，袖口有磨损，黑布鞋。不要华丽官服，是清贫读书人的体面。`;
const XIUCAI_EN = `Song dynasty scholar in his early fifties, lean and slightly stooped but with upright bearing. Long face with weathered sallow skin, fine forehead lines, neatly trimmed grey goatee, clear but gentle tired eyes. Greying hair gathered on top under a dark grey-blue square scholar cap, no bangs. Washing-faded but neat grey-blue cross-collar long robe, old cloth belt, dark worn beizi with frayed cuffs, black cloth shoes. A poor scholar's quiet dignity, not official robes.`;
const XIUCAI_DESC = 'Song dynasty scholar in his early fifties, lean, slightly stooped, long weathered face with fine lines and grey goatee, gentle tired eyes. Dark grey-blue scholar cap, faded but neat grey-blue cross-collar robe, worn dark beizi, black cloth shoes.';

const SHIYIN_ZH = `宋代二十岁秀才之女林诗音，GL文女主。身形纤细，清丽温婉，气质清冷内敛但不失灵气。面部：鹅蛋脸，肤色自然白皙带细微质感（不是瓷娃娃），杏眼清澈、眼尾微挑，眼神聪慧沉静中带着柔情，鼻梁秀挺，唇色淡雅；脸颊有极淡的天然肤色不均或细小雀斑，保留少女的真实生动——不要过度精致的网红脸，不要夸张的锥子下巴。发型：乌黑长发中分，两侧垂落两缕长发，后方绾成低髻，插一根青玉簪。服装：月白与浅青色交领右衽襦裙，领口有极细的淡青暗纹包边，外罩半透明的薄纱褙子（带真实布料褶皱），腰间浅色丝绦，裙摆垂至脚面，素色布鞋——书香门第的素雅，不华丽。`;
const SHIYIN_EN = `20-year-old Song dynasty scholar's daughter, slender and graceful, refined and gentle, quietly intelligent. Oval face with natural skin texture (not porcelain), faint uneven tone or tiny freckles on cheeks, clear almond eyes with slightly upturned corners, calm intelligent gaze with warmth, delicate straight nose, subtle lips — a real lively young woman, NOT an idol face, no exaggerated V-jaw. Black hair parted in the middle with two loose strands, low bun with a jade hairpin. Wearing moon-white and pale cyan cross-collar ruqun with subtle cyan trim, translucent thin beizi with real fabric folds, light silk sash, plain cloth shoes — refined but modest, not flashy.`;
const SHIYIN_DESC = '20-year-old Song dynasty scholar\'s daughter, slender and graceful, refined but warm. Oval face with natural skin texture and faint freckles, clear almond eyes, calm intelligent gaze. Black middle-parted hair in low bun with jade pin. Moon-white and pale cyan cross-collar ruqun, sheer beizi, plain cloth shoes.';

const REPLACEMENTS = [
  {
    name: '李大丫', zh: DADI_ZH, en: DADI_EN, desc: DADI_DESC,
    turnaround: 'Character turnaround sheet, horizontal 16:9 layout. Left third: enlarged three-quarter chest-up close-up of a 19-year-old towering farm girl — round honest sun-warmed face, faint sunburn, genuine rustic expression, NOT an idol face. Right two-thirds: full-body front/side/back turnaround — extremely tall 2-meter Amazonian frame, broad shoulders, massive calloused hands, coarse indigo short jacket with patches, sleeves rolled up, cloth leg wraps. Match the character reference exactly.',
  },
  {
    name: '林秀才', zh: XIUCAI_ZH, en: XIUCAI_EN, desc: XIUCAI_DESC,
    turnaround: 'Character turnaround sheet, horizontal 16:9 layout. Left third: enlarged three-quarter chest-up close-up of a Song-dynasty scholar in his early fifties — long weathered face, fine lines, grey goatee, gentle tired eyes. Right two-thirds: full-body front/side/back turnaround — lean slightly stooped figure, grey-blue scholar cap, faded neat cross-collar robe, worn beizi, black cloth shoes. Match the character reference exactly.',
  },
  {
    name: '林诗音', zh: SHIYIN_ZH, en: SHIYIN_EN, desc: SHIYIN_DESC,
    turnaround: 'Character turnaround sheet, horizontal 16:9 layout. Left third: enlarged three-quarter chest-up close-up of a 20-year-old scholar\'s daughter — oval face with natural skin texture and faint freckles, calm intelligent warm gaze, NOT an idol face. Right two-thirds: full-body front/side/back turnaround — slender graceful figure, middle-parted black hair in low bun with jade pin, moon-white and pale cyan ruqun, sheer beizi. Match the character reference exactly.',
  },
];

const [pid, ...rest] = process.argv.slice(2);
const apply = rest.includes('--apply');
const regen = rest.includes('--regen');
if (!pid) { console.error('用法: node scripts/rewrite-three-characters.mjs <projectId> [--apply] [--regen]'); process.exit(1); }
const project = Projects.get(pid);
if (!project) throw new Error('项目不存在：' + pid);

const MARKERS = ['[CHARACTER REALISM v1]', '[SONG VISUAL v1]'];
let changed = 0;
for (const r of REPLACEMENTS) {
  const a = Assets.list(pid).find((x) => x.name === r.name && x.category === 'character');
  if (!a) { console.log('未找到角色: ' + r.name); continue; }
  const old = String(a.prompt || '');
  const firstMark = Math.min(...MARKERS.map((m) => old.indexOf(m)).filter((i) => i >= 0));
  const tail = firstMark >= 0 ? old.slice(firstMark - 2) : ''; // 保留规则块
  const next = r.zh + '\n' + r.en + ' ' + r.turnaround + tail;
  console.log(`${apply ? '已改' : '[预览]'} ${r.name}: prompt ${old.length} → ${next.length} 字符，保留规则块 ${tail.length > 0 ? '是' : '否'}`);
  changed++;
  if (apply) {
    const patch = { description: r.desc, prompt: next, prompt_used: '' };
    if (regen) { patch.image_path = ''; patch.status = 'pending'; patch.error = ''; }
    Assets.update(a.id, patch);
  }
}
console.log(apply ? `完成，已处理 ${changed} 个角色，清 prompt_used 触发重做。` : '预览未写库。');
