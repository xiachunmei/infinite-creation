// 只改李大丫：用「相对参照」替代无效的绝对数字，让模型真正画出高大魁梧感。
// 保留原有规则块（质感 / 宋视觉 / 风格锚）与 --regen 强制重出机制。
// 用法: node scripts/fix-dadi-build.mjs <projectId> [--apply] [--regen]
import { Projects, Assets } from '../lib/core/index.js';

const ZH = `宋代十九岁北方农家女李大丫，GL文大女主。身材极其高大魁梧——比普通成年男子还高出一头有余，站在人群里像一座铁塔；肩膀极宽，几乎是两个普通妇女的宽度；手臂粗壮如成年男人的小腿，肌肉块垒凸起、青筋微凸；手掌大如蒲扇，骨节分明、布满劳作厚茧。脸庞圆润带婴儿肥，肤色是日晒后的健康小麦色，两颊有淡淡的晒红，脸型略方、眉眼锋利中透着憨直，鼻梁略塌、嘴唇有干裂——是粗朴不精致的乡下姑娘，不是偶像脸，不要锥子下巴，不要冷艳。发型：乌黑浓密的头发用褪色红布条随意扎成高马尾，额前有几缕被汗打湿的碎发。服装：粗布交领右衽短褐，靛蓝或土布本色，布料粗糙有磨损与补丁，袖口挽起露出晒痕和小臂，腰间旧布带，深灰布裤，小腿绑粗布绑腿，黑布鞋。绝对不要武侠护肩、皮甲、华丽丝绸。`;
const EN = `19-year-old Northern Song rural farm girl. MASSIVE TALL BUILD: a full head taller than ordinary men, towering like a tower in a crowd; shoulders nearly twice the width of an average woman's; arms as thick as an adult man's forearm with bulging muscles and visible veins; huge hands with prominent knuckles and thick calluses. Broad round face with baby fat, sun-warmed wheat skin with faint sunburn on cheeks, slightly square jaw, blunt brows, slightly flat nose, sun-chapped lips — a rough unpolished country girl, NOT an idol face, no V-line jaw, no cold glamour. Black hair tied in a high ponytail with a faded red cloth strip, sweat-dampened strands at the forehead. Coarse handwoven indigo cross-collar short jacket with patches, sleeves rolled up, old cloth belt, dark grey trousers, cloth leg wraps, black cloth shoes. NO armor, NO silk.`;
const TURN = `Character turnaround sheet, horizontal 16:9 layout. Left third: enlarged three-quarter chest-up close-up of a 19-year-old towering farm girl — broad round sun-warmed face, blunt features, honest rustic expression, NOT an idol face. Right two-thirds: full-body front/side/back turnaround — HUGE imposing frame, a full head taller than normal adults, extremely broad shoulders nearly twice a normal woman's width, thick muscular arms, huge calloused hands, coarse indigo patched short jacket with rolled sleeves, cloth leg wraps. Show scale contrast: she visibly looms and dominates the frame. Match the character reference exactly.`;

const [pid, ...rest] = process.argv.slice(2);
const apply = rest.includes('--apply');
const regen = rest.includes('--regen');
if (!pid) { console.error('用法: node scripts/fix-dadi-build.mjs <projectId> [--apply] [--regen]'); process.exit(1); }
const project = Projects.get(pid);
if (!project) throw new Error('项目不存在：' + pid);
const a = Assets.list(pid).find((x) => x.name === '李大丫' && x.category === 'character');
if (!a) throw new Error('未找到李大丫角色资产');

const old = String(a.prompt || '');
const marks = ['[CHARACTER REALISM v1]', '[SONG VISUAL v1]'];
const first = Math.min(...marks.map((m) => old.indexOf(m)).filter((i) => i >= 0));
const tail = first >= 0 ? old.slice(first - 2) : '';
const next = ZH + '\n' + EN + ' ' + TURN + tail;
console.log(`${apply ? '已改' : '[预览]'} 李大丫: ${old.length} → ${next.length} 字符，保留规则块 ${tail.length ? '是' : '否'}`);
if (apply) {
  const patch = { description: '19-year-old Northern Song farm girl, a full head taller than ordinary men, towering broad-shouldered frame with thick muscular arms and huge calloused hands. Broad round sun-warmed honest face, not an idol face. Coarse indigo patched short jacket, rolled sleeves, cloth leg wraps.', prompt: next, prompt_used: '' };
  if (regen) { patch.image_path = ''; patch.status = 'pending'; patch.error = ''; }
  Assets.update(a.id, patch);
  console.log(regen ? '完成：已清旧图，待重做。' : '完成。');
} else console.log('预览未写库。');
