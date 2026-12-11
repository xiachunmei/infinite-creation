---
name: wf-cinematic-visual
description: Western-fantasy cinematic visual prompt library for characters, environments, combat and VFX. Use when writing image or video prompts for the novel-to-video pipeline that need ornate, fluid, non-clichéd, camera-visible frames. Outputs English prompt fragments; Chinese text is instruction only. Do not replace image-prompt-writing, h3-prompt-writing or sd-* engines — load this alongside them as the visual vocabulary layer.
---

# 西幻电影感视觉词库（Western Fantasy Visual Lexicon）

这是**词库 + 门禁**，不是新流程。所有英文片段可直接复制进 `prompt` / `video_prompt`；中文段落只是使用说明。

优先级：**故事可见性 > 物理因果 > 具体细节 > 风格形容词**。
本项目小说成片供改编剧本使用，所以每个镜头必须能被摄影机拍到、能被剪辑成戏；不写心理形容和抽象抒情。

## 1. 七层提示词骨架（顺序固定）

每条视频/图像提示词按此顺序写，缺层视为不合格：

1. `STORY BEAT` — 一镜一事：前一个动作的后果 + 本镜的可见动作
2. `SUBJECT` — 3–5 个跨镜重复的识别锚点（不是全身外貌复述）
3. `PLACE` — 地点锚点 + 前/中/后三层 + 一条引导线
4. `LIGHT` — 光源、方向、色温、软硬、遮挡、阴影落点
5. `CAMERA` — 焦段 + 机位高度 + 一个主运镜 + 速度变化
6. `CONSEQUENCE` — 接触点、形变、碎屑、余温、声音
7. `GRADE` — 胶片/调色/颗粒 + 负面约束

英文骨架模板：

```text
[STORY BEAT: visible cause-and-effect in one action];
[SUBJECT: 3-5 identity anchors, same wording as bible.md];
[PLACE: anchor + foreground / midground / silhouette + leading line];
[LIGHT: motivated source, direction, color temperature, hard or soft, where the shadow falls];
[CAMERA: lens + camera height + one dominant movement + speed change];
[CONSEQUENCE: contact point, deformation, debris, residue, sound];
[GRADE: film stock / palette / grain]; avoid [cliche list].
```

## 2. 反俗套门禁（Anti-slop gates）

### 2.1 禁用词与替换（硬规则）

| 不要写 | 改成可见证据 |
|---|---|
| `cinematic` | `35mm anamorphic, 2.39:1, 180-degree shutter, fine 35mm grain, halation on highlights` |
| `epic / massive` | `the standard-bearer is waist-deep in ash; three shields visible above the wall line` |
| `beautiful / gorgeous` | `light catches the repoussé vines on the pauldron; the hem dampens where it drags` |
| `stunning / majestic` | `a scale cue: one unarmored figure at one-tenth the height of the gate` |
| `volumetric lighting` 滥用 | `one shaft through the lancet window, dust visible only inside the beam` |
| `glowing eyes / magic aura` | `the torch nearest her dims; frost creeps along the groove under her boot` |
| `8K / ultra detailed / masterpiece` | 整段删掉，换成材质名和光源方向 |

### 2.2 八条硬规则

1. **一镜一钩子**：每镜至少一个「故事残留物」——被龙息烧掉一半的家族纹章、卡在第三片鳞里的剑、靴子里未送出的干花。必须是镜头拍得到的物件，不为「有趣」凭空加伤疤。
2. **一势力一视觉法则**：借鉴 Weta 的中土设计逻辑——远处也能靠剪影/材质/纹样分辨阵营。例：精灵=新艺术藤蔓 + 冷银/青铜 + 流线刃；矮人=零曲线几何 + 野猪纹章 + 锻铁；亡灵=盐白骨色 + 蜡封黑 + 无反光布。禁止所有势力都「黑甲 + 红眼 + 发光符文」。
3. **光必须有动机**：先写画面内或环境里合理的光源（火把、月、彩窗、熔岩、闪电），再写它落在谁身上、暗部留多少。`negative fill on the camera-right side of the face` 比 `dramatic lighting` 有效。
4. **特效物理化**：魔法光必须照到环境——湿地反光、灰尘显形、邻脸被照亮、热源让空气抖动。写清路径、代价、残留物。
5. **不堆人数**：写 `thousands of soldiers` 模型只会给你糊状人群。改写成 2–3 个可辨认剪影 + 旗号 + 尘雾 + 一面倾斜的枪线。
6. **动作三段链**：`anticipation → contact → consequence`，打戏 **0.8–1.5 秒一段**（文戏可放宽到 2–3 秒）。不写 `fights intensely`，写 `weight shifts to the rear foot, shoulder leads the cut, the blade stops in the mail ring, the ring deforms`。
7. **镜头别乱飞**：一镜只允许一个主运镜 + 一次速度变化，且运镜由人物动作或视线驱动。无动机的 360° 环绕、慢动作滥用都是 AI 味重灾区。
8. **流畅=方向一致**：连续镜里力量方向、人物左右位置、衣摆滞后方向必须延续；`video_prompt` 不复述外貌，只写动作+镜头+后果，避免与 `bible.md` 打架。
9. **打戏要快切**：`24fps throughout`，接触帧即切，2–3 个硬切完成一次交手。禁止 `48fps / 60fps / 120fps` 慢动作插入、禁止长反应镜头、禁止环绕英雄的慢镜头；后果镜头只留一个可读动作就切走。

### 2.3 通用负面词（按模型能力选用，别一次堆满）

```text
generic AI fantasy, plastic skin, waxy armor, rubber limbs, weightless impact,
random glowing particles, excessive bloom, lens flare soup, floating hair in vacuum,
identical faces across factions, glowing eyes on everyone, random scars,
symmetrical sword clash, unmotivated orbit shot, slow motion, high frame rate combat,
lingering reaction shot, teal-and-orange grade, flat evenly lit frame, faceless crowd,
gibberish text, watermark
```

## 3. 角色提示词库

### 3.1 材质与剪影（挑 1–2 条，不要全堆）

```text
burnished steel plate over blackened mail, boiled-leather gorget, dulled edges at the joints
bronze leaf-edged elven mail, Art Nouveau vine repoussé, warm patina in the grooves
forged iron with boar-tusk motifs, zero curved lines, hammer marks left visible
surcoat of faded heraldic crimson over mail, half-scorched sigil on the chest
heavy wool huntsman's cloak, waterproofed with wax, torn at the hem by a thorn branch
silk samite mantle, brocade of a heraldic beast, stiff enough to hold a cast shadow
mail rings individually readable at the collar, one ring missing at the clavicle
greaves strapped over worn leather, mud dried in the crease behind the knee
```

### 3.2 可见表演（替代情绪形容词）

```text
jaw set, nostrils flared, eyes tracking something offscreen left
grip whitening on the sword hilt, thumb pressing the crossguard
shoulders drop one beat after the order is given
cloak lags behind the turn, catching on the pauldron for a frame
loose braid whips across the visor and sticks briefly on the metal
she does not blink; the torch flame reflects in one eye only
```

### 3.3 完整示例（可直接投喂）

**骑士（与 bible 锚点合并使用）：**

```text
A weathered knight in burnished steel plate over blackened mail, boiled-leather gorget,
a surcoat of faded heraldic crimson with the sigil half-scorched on the chest;
square jaw, aquiline nose, a grey scar through the right eyebrow, salt-and-pepper stubble.
He stands in a flooded crypt, waist-deep shadow, one hand resting on a pommel worn bright
at the grip. A single torch at frame left throws hard light across his cheekbone;
negative fill on camera-right leaves that eye in deep shadow, damp stone bouncing a cold
sliver of light under the chin. 50mm, eye level, slow push in, halation on the torch.
Water drips behind the gorget, his boot has displaced a thin skin of silt. 35mm grain,
desaturated bone white and oxblood. Avoid glowing eyes, plastic armor, symmetric pose.
```

**精灵游侠（文化法则：新艺术藤蔓 + 青铜，不是通用银甲）：**

```text
An elven ranger, tall and narrow-shouldered, long ash-blond braid, bronze leaf-edged mail
under a dark green hunting cloak, Art Nouveau vine repoussé on the breastplate, a slim
bronze knife with a flowing leaf-shaped blade. She
is at the edge of a salt marsh at dusk, reeds in the foreground, a half-sunk bell tower
on the horizon, a single heron as scale cue. Overcast sky gives soft top light; a lantern
at her hip throws a small warm pool on the reeds immediately beside her. 85mm, low
shoulder height, handheld micro-drift, slow push. Her cloak settles one beat after she
stops, the braid swings once and catches on the gorget. Cool verdigris and parchment,
fine grain. Avoid elven blonde cliché, glowing runes, floating hair, lens flare.
```

## 4. 场景提示词库

### 4.1 建筑与材质（西幻，不用「通用城堡」）

```text
flying buttress, ribbed vault, lancet window, rose window, machicolation,
portcullis with its iron teeth worn glossy, cloister walk, crypt with removed reliquary,
keep stair spiraling clockwise, collapsed drawbridge, moat green with weed,
lead-camed glass, ashlar limestone, weathered lime mortar, iron strapping,
slate roof, damp moss in the north-facing joints, salt bloom on the lower wall
```

### 4.2 反套路地点（替换「阴森城堡/酒馆/森林」）

```text
an abandoned customs house at a salt-fed estuary, toll chains still hanging
a half-flooded crypt after the saint's bones were moved out
a bell tower with no bell, only the rope worn through
a royal orchard where every tree was grafted with a different heraldic crest
an army camp at dawn with the tents still pitched and the fires just cold
a monastery scriptorium with the ink frozen in the wells
a border watch-post built into the rib of a dead dragon
a flooded nave where the pews have been chained together against the current
a smithy that only makes funeral nails
a court hall where the banners are hung upside down
the customs road at the exact point where two kingdoms' mile markers disagree
a shrine whose statue has been deliberately turned to face the wall
```

### 4.3 空间与光

```text
one foreground frame (branch / arch / broken shield), one midground landmark,
one background silhouette; a wet stone groove leads the eye to the landmark.
Single motivated source: a torch throwing hard 3200K light, shadows falling to frame right;
negative fill on the opposite cheek; bounce from wet stone under the jaw.
A shaft through a lancet window, dust visible only inside the beam.
Storm break: sun hits one strip of the wall while the rest stays in slate shadow.
Candlelight: warm pool of one meter radius, everything beyond falls to blue-black.
Moon: broad soft overhead, no visible source, long shadows toward camera.
```

### 4.4 非「青橙」配色（6 组，轮换用）

```text
bone white / oxblood / tarnished brass
ash grey / heraldic crimson / wet slate
moss green / candle amber / unbleached linen
indigo night / frost silver / pale gold
umber / sulfur yellow / charcoal
verdigris / rust / parchment
```

### 4.5 完整场景示例

```text
An abandoned customs house at a salt-fed estuary at low tide, toll chains still hanging
from a rusted crane; foreground: a half-submerged cargo rope; midground: the customs
counter with its surface eaten by salt; background: a single leaning mast on the mudflat.
The wet groove in the stone floor leads to the counter. A storm break lights only one
strip of the ashlar wall, the rest stays wet slate. Salt bloom whites the lower meter of
the wall. 35mm, camera at eye height on the threshold, slow dolly in, no handheld shake.
Water laps once at the rope; a chain swings a few centimeters after the wind drops.
Ash grey, heraldic crimson on the torn banner, wet slate, fine grain. Avoid generic
medieval tavern, teal-orange grade, floating debris, evenly lit frame.
```

## 5. 打斗提示词库

### 5.1 节拍语法（每段 2–3 秒，一击一段）

```text
ANTICIPATION: [weight shift] + [weapon/body starts] + [where the eyes look]
CONTACT: [exact contact point] + [force direction] + [material response]
CONSEQUENCE: [deformation] + [debris] + [sound] + [who is out of position]
```

### 5.2 物理化动作片段

```text
weight shifts to the rear foot before the cut; the shoulder leads, the wrist snaps at impact
the blade stops in a mail ring instead of passing through; one ring deforms, two jump loose
the shield takes the blow, the straps stretch, the forearm inside the guard absorbs it
his boot skids half a step in the mud, leaving a trough with a raised lip
a mace catches the edge of the pauldron; the dent folds inward, the ring does not break
the axe bites into a roof beam; splinters fly toward camera and the weapon is stuck for a beat
a glancing blow scrapes the visor; the sparks are short, orange, and die on the wet stone
the parry rings once, a flat dead sound, not a musical chime
her elbow stays close; the short thrust goes under the raised guard, not through it
he lets the hit arrive with the knees bent, so the force goes into the ground
```

### 5.3 镜头片段

```text
24mm low tracking at shoulder height, keeps both boots in frame
50mm tight on the grip, rack focus to the eyes at the moment of contact
whip pan follows the axe and lands on the dented shield
90mm insert on the deformed mail ring, 24fps throughout, no high-frame-rate insert
180-degree shutter leaves a short, readable trail on the blade, not a neon ghost
the cut happens on the impact frame; cut immediately to the consequence, no lingering hold
```

### 5.4 替换俗套打法

| 俗套 | 替代 |
|---|---|
| `spins three times and slashes everyone` | `a shield-bash creates the opening; one short thrust ends it` |
| `blue/red energy beams collide` | `an incendiary arrow buries in the thatch; real flame spreads downwind` |
| `five enemies fly back simultaneously` | `one attacker stumbles into another; both go down in a tangle` |
| `glowing sword trails` | `the edge is wet; a fine spray comes off it on the follow-through` |
| `slow-motion orbit around the hero` | `camera stays behind the shield; the impact shakes it out of focus` |

### 5.5 完整打斗示例

```text
0-3s: The knight shifts weight to the rear foot, shoulder leading a short cut; 24mm at
shoulder height tracks the shield edge. ANTICIPATION: the attacker's axe rises, his left
foot still planted. CONTACT: the axe lands on the upper rim of the shield, the straps
stretch, the forearm absorbs it; a flat dead ring. CONSEQUENCE: the shield tilts, mud
squirts from under his boot, the attacker's guard is open for one beat. 24fps throughout,
180-degree shutter, cut on the impact frame, no slow motion; desaturated bone white and
oxblood. Avoid wire-fu, floating hits, simultaneous enemies, neon trails.
```

## 6. 特效 / VFX 词库

### 6.1 魔法四定律（每条特效都写全）

`SOURCE（从哪来）→ PATH（怎么走）→ INTERACTION（照到/碰到什么）→ RESIDUE（留下什么）`

例：
`SOURCE: warmth drawn from the nearest torch → PATH: a thin ember line along the floor groove → INTERACTION: the torch dims, dust appears only inside the light → RESIDUE: a dark scorch with no flame.`

### 6.2 12 条具体特效（替换「发光粒子」）

```text
ember motes cling to damp stone, then lose glow one by one as they settle
frost creep follows the groove in the flagstone, branching only where the stone is wet
a ward shimmer bends falling rain; droplets slide around an invisible dome and pool at its rim
holy light picks out dust in the beam and casts a hard angular shadow behind the altar
blood magic draws warmth from nearby torches; the flames shrink, the air goes grey
a summoning circle etches frost into wet stone, then cracks along an old repair line
dragon breath leaves glassy slag, a heat shimmer, and smoke that rises from the grass roots
a step through the veil leaves ozone, displaced snow, and one footprint upside down
necromancy: breath fog turns grey, joints move a half-beat after the tendon pulls
scrying shows on a silver mirror surface, not a blue hologram
a blessing warms the fabric from the inside; no runes float in the air
a curse's shadow detaches one beat late and stays half a step behind
```

### 6.3 完整特效示例

```text
The mage pushes both hands out; warmth is drawn from the two torches flanking her, and
both flames shrink. A thin ember line runs along the floor groove toward the stone giant,
lighting the dust only where it passes. The beam strikes the giant's knee; the stone
cracks along an old repair line and a scorch remains with no flame. Wet stone throws the
light back onto her jaw from below. 50mm low angle, quick push in, 24fps throughout,
hard cut after the crack, no slow-motion insert. Ash grey, sulfur yellow, charcoal. Avoid random particles,
purple glow, screen-filling magic circle, lens flare, no environmental reaction.
```

## 7. 接入现有链路（不改现有 skill）

- `image-prompt-writing`：在其 `Detail checklist` 之后加载本词库，只借材质/光/配色片段；**仍然输出英文 `{"prompt","negative_prompt"}`，仍保持场景板空镜、三视图一致性**。
- `novel-to-video`：在第 2 步 `style.md` 里追加一段 `Visual law`（一势力一法则 + 主色对 + 焦段偏好）；第 5 步 `video_prompt` 只取「动作 + 镜头 + 后果」三层，外貌继续引用 `bible.md`。
- `h3-prompt-writing`：保留原有格式与动作三相链，只把 `cinematic / beautiful` 之类抽象词替换成本词库的可见证据。
- `sd-combat-engine` / `sd-xuanhuan-engine`：词库只补西幻文化词和物理后果，不覆盖它们的八句母版、手部锁、元素三层规则。
- 单条 prompt 从每类选 2–4 条片段即可；全库堆满会让模型失焦。

## 8. 出片前自检（10 项）

1. 这一镜拍得到吗？有没有心理描写/抽象形容词漏进来？
2. 有可见的故事残留物吗？
3. 这个势力的视觉法则和敌方区分得开吗？
4. 光源在画面里合理吗？暗部有没有留形？
5. 焦段、机位高度、运镜是否只写了一个主运动？
6. 打斗是否有接触点和受力方？谁被打乱了重心？
7. 特效是否有来源、路径、环境反应、残留？
8. 连续镜的力量方向、左右位置、衣摆滞后是否一致？
9. 有没有出现禁用词或俗套桥段（环绕、粒子、发光眼、青橙）？
10. 角色锚点措辞是否和 `bible.md` 完全一致？

## 9. 来源

- StudioBinder, *Film Lighting Terms*: https://www.studiobinder.com/blog/film-lighting-terms/
- StudioBinder, *What is Motivated Lighting*: https://www.studiobinder.com/blog/what-is-motivated-lighting
- 9 Ways to Level Up Your Lighting on Set（negative fill / flag）: https://img1.wsimg.com/blobby/go/e1bc5084-1dc3-42ec-8159-642f242fd240/downloads/1c5d582b-8e01-4e1b-9d3c-0e2ac232430a/Lighting_9%20EASY%20WAYS%20TO%20LEVEL%20UP%20YOUR%20LIGHTING.pdf
- Wikiprompt, *Epic Fantasy Warrior Battle — VEO 3 JSON Prompt*: https://www.wikiprompt.org/epic-fantasy-warrior-battle-veo-3-json-prompt
- AI VideoWeb, *Kling 2.5 电影视频生成提示指南*: https://aivideoweb.com/cn/blog/detail/Kling-2-5-AI-Prompt-Guide-for-Cinematic-Video-Generation-fda0507a5902
- Ideart, *史诗奇幻战斗多镜头提示词（Seedance 2.0）*: https://ideart.ai/zh/video-prompts/multi-angle-scene-generation-prompt-oshi-no-ko-style-2890
- OpenArt, *反「AI 味」实战指南*: https://openart.ai/zh-cn/blog/how-to-avoid-ai-slop
- 彼得·杰克逊/维塔工作室美术设计原则（每一件武器背后有故事、不同军团远处可分辨）: https://cinehello.com/stream/60074
