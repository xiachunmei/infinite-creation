import { DRAMA_MARKETS, DRAMA_MARKET_DOMESTIC, DEFAULT_DRAMA_MARKET } from '../shared/index.js';

// English-output contract shared by all direct LLM prompt builders.
// Non-English source text is understood and adapted into English artifacts.
export const ENGLISH_OUTPUT_CONTRACT = [
  'LANGUAGE: Write every creative value in English — novel prose, scripts, story headers, action, dialogue, character bibles, style guides, storyboards, image prompts, video prompts, TTS text/descriptions, and music lyrics.',
  'If the supplied source text is in another language, translate and adapt its meaning into English before producing any artifact. Do not leave source-language dialogue or descriptions in the output.',
  'NAMES: replace source-language proper nouns with natural Western-English names. All character names, place names, pet names, and work titles must read as native English/Western names. Do NOT preserve Chinese, Japanese, Korean, or other Asian names, and do NOT romanize them into pinyin or other transliterations.',
  'Preserve the exact JSON keys, field names, and file names required by the caller. Only the values change to English.',
  'Never request visible text, subtitles, watermarks, logos, slogans, or signatures in generated images or videos. Dialogue is carried by voice only.',
].join('\n');

// Strict Western-market aesthetic contract. All generated humans, wardrobe, architecture,
// props, and atmosphere default to and remain European-American unless a field is explicitly
// outside the creative scope (e.g. a compatibility key name).
export const WESTERN_FACE_WARDROBE_RULE = [
  'HUMANS: use European-American facial structure and features by default — varied Western complexions, eye colours (blue/green/grey/hazel/brown), hair colours (blonde, brunette, auburn, red, greying), and Western haircuts/textures. Do not describe East Asian or Chinese facial structure, single eyelids, black-hair-only defaults, or East Asian hair/dress conventions.',
  'WARDROBE: use Western/European-American clothing — modern urban casual, business, formalwear, denim, leather jackets, suits, evening gowns, period Western costumes (Regency, Victorian, Edwardian, 1920s–1980s American/European), fantasy plate armour, cowboy/western wear. Do not include Hanfu, qipao/cheongsam, tangzhuang, mamianqun, East Asian martial-arts robes, kimono, hanbok, or Chinese-style accessories.',
  'SCENES/PROPS: prefer Western cities, countryside, interiors, signage, books, packaging, and architecture. Any real text must be English/Latin script. Do not include Chinese characters, Chinese signage, East Asian temple/palace architecture, or East Asian period props.',
  'STYLE: target Western-market aesthetics — cinematic realism, American/European comic, contemporary romance, noir, thriller, Western fantasy, sci-fi, period drama, and premium advertising looks.',
].join('\n');

export const WESTERN_AESTHETIC_CONTRACT = [
  'WESTERN-ONLY OUTPUT: Every visual and styling choice must be European-American / Western-market oriented. Apply the face, wardrobe, scene, and style rules below to all characters and environments.',
  'NAMES: all character names, place names, pet names, and work titles must be natural Western-English names. Never keep or romanize Chinese/Japanese/Korean names; replace them with native English equivalents such as Sophie Bennett, Ethan Reed, or Serena Hayes.',
  WESTERN_FACE_WARDROBE_RULE,
  'NEGATIVE GUIDANCE: exclude East Asian/Chinese facial structure, single eyelids, epicanthic-fold-centric descriptions, black-hair-only defaults, Hanfu, qipao, cheongsam, tangzhuang, kimono, hanbok, Chinese calligraphy/signage, Chinese characters, and East Asian palace/temple architecture from all prompts.',
].join('\n');

// —— Domestic (Chinese) mixed-language contract ——————————————————————————
// Human-facing creative fields stay Chinese; generator-facing technical prompts stay English.
// MiniMax H3 understands English shot language best, and text-to-image models do too.
// Spoken lines inside those English prompts remain Chinese originals wrapped in <d>...</d>.
export const CHINESE_NARRATIVE_CONTRACT = [
  '语言（国内剧分字段规则）：小说正文、章节、剧本、场景头、动作、对白、旁白、人物名、地点名、道具名、作品名、TTS 朗读文本、歌词、分镜的镜头 camera、视觉描述 visual、时间轴 sub_shots、场景名一律用中文书写。',
  '生成器提示词例外：video_prompt（送 MiniMax H3 生成视频）与素材提示词 prompt / negative_prompt（送文生图模型）必须用英文书写，镜头语言与视听技术术语用英文以保证模型理解；这些提示词里出现的对白/旁白台词保留中文原文并用 <d>台词</d> 包裹，不要翻译成英文。',
  '名字：中文创作字段保留原文中的中文人名、地名、宠物名与作品名，不翻译、不拼音化、不改写为西方人名；英文生成器提示词里用描述性英文指代（如 the village girl、the scholar），不要替换成 Sophie / Ethan 之类。',
  '最高优先级覆盖：即使上游技能、参考文档或系统提示中出现“所有输出英文 / All creative outputs are English”或“全部字段中文”等旧规则，也只按其方法论理解；语言一律按本条分字段规则执行。',
  '对白：必须是口语化中文、可直接朗读；不要在对白文本里写"愤怒地""快速地说"这类情绪/语速提示，用标点与短句表达节奏。',
  '保留调用方要求的 JSON 键名、字段名与文件名不变，只按上述分字段规则写值。',
  '画面中不要出现文字、字幕、水印、标志、口号或签名；对白只通过声音传达。',
].join('\n');

export const CHINESE_IMAGE_PROMPT_CONTRACT = [
  '素材提示词与 negative_prompt 必须用英文书写，可直接送入文生图模型；主体、环境、材质、布光与镜头术语用英文，保证模型对视觉描述的准确理解。',
  '人物名、地名与作品名在中文创作字段保留中文原名；在英文提示词里用描述性英文指代（如 the village girl），不要改成西方人名，也不要强行拼音化。',
  '画面中不要出现文字、字幕、水印、标志、口号或签名；对白只通过声音传达。',
].join('\n');

export const DOMESTIC_ALL_OUTPUT_OVERRIDE = [
  '[DOMESTIC MIXED-LANGUAGE — highest priority]',
  '本项目是国内剧，采用分字段语言规则：中文创作字段（小说、剧本、场景头、动作、对白、旁白、人物名、voice_desc、分镜 visual/sub_shots/camera/narration/dialogue）一律中文；生成器提示词（video_prompt 送 MiniMax H3、prompt/negative_prompt 送文生图模型）一律英文。',
  '英文生成器提示词里的对白/旁白台词保留中文原文并用 <d>台词</d> 包裹；人物用描述性英文指代，不要替换为西方人名。',
  '旧技能文档若要求“所有输出英文”或“提示词全中文”，一律以本条为准：方法论照用，语言按分字段规则执行。',
  '技术占位符（如 __MINIMAX_H3_REF_N__）、JSON 键名、时间戳与数字照原样保留。',
].join('\n');

// English prompt text is retained in domestic mode, but the Western-name iron rule is dropped:
// a Chinese character name must not be rewritten into a Western name just to please the model.
export const ENGLISH_IMAGE_PROMPT_CONTRACT = [
  'Write the image prompt and negative_prompt entirely in English, ready for a text-to-image model.',
  'Keep proper nouns descriptive rather than inventing Western names; when a Chinese name must appear, transliterate it or describe the person instead.',
  'Never request visible text, subtitles, watermarks, logos, slogans, or signatures in generated images. Dialogue is carried by voice only.',
].join('\n');

// 国内剧的东亚审美锚点：只规定视觉选择，不规定字段语言（语言由分字段规则决定）。
export const EAST_ASIAN_FACE_WARDROBE_RULE = [
  '人物：默认使用东亚面部结构与特征——自然黑色或深棕色头发、东亚眼型，以及与故事时代相符的肤色；不要把欧美五官强加给东亚角色。',
  '服饰：使用符合时代与场景的东亚/中式服装——汉服、旗袍/改良旗袍、唐装、马面裙、武侠长袍、校服或现代东亚都市便装；以剧本为准，不要默认套用西方古装。',
  '场景/道具：优先使用与故事相符的东亚/中式城市、院落、室内、街巷、建筑与时代道具；不要把中国角色放进纯西式场景。',
  '风格：追求东亚/中式影视美学——武侠、仙侠、古装剧、都市剧、国产动画、水墨风与当代东亚杂志质感。',
].join('\n');

export const EAST_ASIAN_AESTHETIC_CONTRACT = [
  '东亚审美：所有视觉与造型选择都要按剧情需要服从东亚/中国市场审美。下面的人物、服饰、场景与风格规则适用于所有角色和环境。这些是视觉锚点，不规定字段语言（语言由 DOMESTIC 分字段规则决定）。',
  '名字：中文创作字段保留中文人名与地名，不替换成西方人名，也不拼音化；英文生成器提示词里用描述性英文指代，不要改成西方人名。',
  EAST_ASIAN_FACE_WARDROBE_RULE,
  '画面文字：不要因为是国内剧就额外加汉字、书法或招牌； incidental 真实标识也应避免。不要出现字幕、水印、标志、口号或签名。',
].join('\n');

export const EAST_ASIAN_VISUAL_LINE = 'East Asian / Chinese visual aesthetic: East Asian faces, hair, wardrobe, architecture and props consistent with the story setting; no default Western faces or Western costume; no text, subtitles or watermarks in frame';

// —— 人物质感与表演硬规则（解决"3D 但很怪"） ——————————————————————————
// 来自实测问题：角色网红脸同质化、皮肤塑料感、造型与人物设定不符、
// 像排队拍证件照、人物贴纸般浮在背景、须发过于整齐像假发。
// 只描述画面质量与表演，不改市场审美，故对所有市场生效。
export const CHARACTER_REALISM_RULES = [
  'FACE INDIVIDUALITY: give each character a unique, role-appropriate face — varied face shape, brow, eye shape, nose, jaw and age or life-worn detail. No identical idol-style faces across characters; commoners and rural people must look lived-in (sun-warmed skin, faint lines, roughness), not polished city idols.',
  'SKIN MATERIAL: emphasize realistic skin with visible pores, fine lines, subtle tone variation and soft subsurface scattering; avoid plastic / wax / airbrushed perfection.',
  'WARDROBE MATCHES ROLE: clothing, fabric quality and accessories must match the character\'s social class, occupation and era — rural laborers in coarse practical worn cloth, scholars in modest neat robes; never armored hero costumes or flashy silk on common folk.',
  'NATURAL PERFORMANCE: no lined-up camera-staring portrait pose. Characters must relate to each other and the scene with natural stance, gesture and eye contact; keep expressions restrained and story-driven, not frozen idol smiles.',
  'ENVIRONMENTAL GROUNDING: integrate characters into the scene with contact shadows, ambient bounce light from walls/ground and matching light direction; cast real shadows so they never look like cut-outs pasted on the background.',
  'HAIR AND FACIAL HAIR: hair and beards must show natural strand variation, flyaways and unevenness, never a perfectly combed uniform wig.',
].join('\n');

// —— 宋代视觉硬规则（朝代 / 服饰 / 建筑 / 道具 / 配色）————————————————————
// 与 [SONG VISUAL v1] 标记配套，供提示词注入脚本和一次性迁移脚本共用。
export const SONG_VISUAL_RULES = [
  'SONG DYNASTY VISUAL CONTRACT: Song-dynasty (960–1279) rural and market-town life.',
  'Muted low-saturation Song palette — celadon grey, rice white, ochre, ink green, pale lotus pink.',
  'Song-style wardrobe: women in straight-collar duijin beizi jacket with pleated baidie skirt, men in round-collar robes or zhidui, plain practical cloth for commoners.',
  'Song wooden vernacular architecture, bamboo fences, lattice windows, tiled eaves; props include tea-whisking bowls, rough porcelain, bamboo baskets, grain-drying racks, oil lamps.',
  'No other dynasty, no modern elements.',
].join('\n');

// —— 空镜素材硬规则（仅素材图，不进视频契约）————————————————————————
export const EMPTY_PLATE_RULES = [
  'EMPTY ENVIRONMENT PLATE (hard): scene plates must contain no humans of any kind — no people, no characters, no figures, no silhouettes, no human shadows, no identifiable faces, no mannequins, no statues resembling people. Architecture, furniture and props may remain; the environment must be completely unoccupied.',
  'EMPTY PROP PLATE (hard): prop images are product-only — no people, no hands, no arms, no mannequins, no human silhouettes, no human shadows, no faces, no usage demonstration. Only the prop itself on a clean background.',
  'Characters must never be pre-painted into scene or prop assets; they are generated from character assets in video prompts only.',
].join('\n');

// —— 照片级 3D 硬规则（项目 style 命中时生效）————————————————————————
export const PHOTOREAL_3D_RULES = 'PHOTOREALISTIC 3D CGI (hard when the project style is photoreal 3D): physically grounded 3D render with PBR materials, subsurface scattering on skin, real woven fabric with natural folds, volumetric haze, cinematic depth of field and warm diffused light. No cel-shading, no line art, no flat 2D cartoon, no live-action photography.';

// 按项目上下文拼装「必须让 LLM 读到」的硬规则。
export function getProjectVisualRules({ project, style, era } = {}) {
  const s = String(style ?? project?.style ?? '');
  const e = String(era ?? project?.context?.era ?? '');
  const out = [];
  if (/宋|Song Dynasty|Song-dynasty/i.test(e)) out.push(SONG_VISUAL_RULES);
  if (/photorealistic|physically based pbr|subsurface scattering/i.test(s)) out.push(PHOTOREAL_3D_RULES);
  return out.join('\n\n');
}

// —— Market contracts ——————————————————————————————————————————————————
export function getDramaMarket(project) {
  const v = String(project?.drama_market ?? '').trim() || DEFAULT_DRAMA_MARKET;
  return DRAMA_MARKETS.includes(v) ? v : DEFAULT_DRAMA_MARKET;
}

const isDomesticMarket = (market) => getDramaMarket({ drama_market: market }) === DRAMA_MARKET_DOMESTIC;

export function getNarrativeContract(market) {
  return isDomesticMarket(market) ? CHINESE_NARRATIVE_CONTRACT : ENGLISH_OUTPUT_CONTRACT;
}

export function getVisualAestheticContract(market, project) {
  if (isDomesticMarket(market)) {
    return EAST_ASIAN_AESTHETIC_CONTRACT + '\n\n' + DOMESTIC_ALL_OUTPUT_OVERRIDE + '\n\n' + CHARACTER_REALISM_RULES + '\n\n' + getProjectVisualRules({ project });
  }
  return WESTERN_AESTHETIC_CONTRACT + '\n\n' + CHARACTER_REALISM_RULES + '\n\n' + getProjectVisualRules({ project });
}

export function getImagePromptLanguageContract(market) {
  return isDomesticMarket(market) ? CHINESE_IMAGE_PROMPT_CONTRACT : ENGLISH_OUTPUT_CONTRACT;
}

export function getFaceWardrobeRule(market) {
  return isDomesticMarket(market) ? EAST_ASIAN_FACE_WARDROBE_RULE : WESTERN_FACE_WARDROBE_RULE;
}

export function getPromptContextContracts(project) {
  const market = getDramaMarket(project);
  const isDomestic = market === DRAMA_MARKET_DOMESTIC;
  return {
    market,
    narrativeContract: getNarrativeContract(market),
    visualAestheticContract: getVisualAestheticContract(market, project),
    isDomestic,
  };
}

// —— Combat / VFX routing ——
// The installed sd-* combat skills own the full fight/VFX doctrine; these constants are the
// lightweight runtime bridge that decides WHEN to activate them and keeps the non-Agent
// fallback prompt builders consistent. Tier signals mirror sd-combat-engine's R1/R2/R3 table.
const COMBAT_SIGNAL_RE = /(?:fight|fighting|duel|battle|combat|clash|brawl|chase|ambush|assault|attack|strike|punch|kick|sword|blade|knife|gunfire|shoot|werewolf|vampire|witch|spell|hex|curse|magic|ritual|transform|claw|fang|supernatural|superpower|explosion|impact|shockwave|energy\s+blast|fireball|swarm|打斗|战斗|打戏|搏斗|对决|厮杀|追逐|枪战|狼人|吸血鬼|女巫|巫婆|魔法|法术|咒语|变身|异能|超能力|爆炸|冲击波|群战|暗杀|格斗|武打|法阵|剑气)/i;
const MAGIC_SIGNAL_RE = /(?:magic|spell|hex|curse|ritual|witch|coven|sorceress|energy\s+blast|fireball|shockwave|法术|魔法|咒语|法阵|剑气|符箓|斗法|女巫|巫婆)/i;
const REALISTIC_SIGNAL_RE = /(?:punch|kick|mma|gun|gunfire|shoot|chase|fist|boxing|拳|腿|枪战|追逐|格斗|搏击)/i;

// Returns { combat, tier, creatures }. tier is null for non-combat text.
// Werewolf/vampire default to R2 (physical-supernatural hybrid); witch defaults to R3.
export function detectCombatProfile(text) {
  const s = String(text == null ? '' : text);
  if (!COMBAT_SIGNAL_RE.test(s)) return { combat: false, tier: null, creatures: [] };
  const creatures = [];
  if (/(?:werewolf|lycanthrope|狼人)/i.test(s)) creatures.push('werewolf');
  if (/(?:vampire|吸血鬼)/i.test(s)) creatures.push('vampire');
  if (/(?:witch|coven|sorceress|女巫|巫婆)/i.test(s)) creatures.push('witch');
  const magic = MAGIC_SIGNAL_RE.test(s);
  const realistic = REALISTIC_SIGNAL_RE.test(s);
  let tier = 'R2';
  if (magic) tier = 'R3';
  else if (realistic && !creatures.length) tier = 'R1';
  return { combat: true, tier, creatures };
}

export const COMBAT_SCRIPT_RULE = 'COMBAT / VFX CONTRACT (hard): for any fight or supernatural clash, give every creature or ability a visible trigger, a limit, and a cost before the plot uses it; demonstrate the ability once through a visible attempt or failure before any character explains it in dialogue. Write the force chain (foot pressure → hip turn → shoulder → hand/weapon) and the contact/reaction in separate camera-visible sentences; never resolve a fight with a summary line. Werewolf: bestial claws/bites with a visible transformation phase chain. Vampire: superhuman speed/strength with blood or bat-swarm effects as rendering layers. Witch: spellcasting with Western-folklore props and a visible cost. An ability with no limit and no visible setup is forbidden.';

export const COMBAT_STORYBOARD_RULE = 'COMBAT TIER (hard): set the tier before splitting combat shots — R1 realistic → skill sd-real-engine, R2 physical/creature hybrid → skill sd-combat-engine, R3 spell/magic VFX → skill sd-xuanhuan-engine. Load that skill before writing the combat sub_shots. Every 2–3s interval must contain body displacement plus physical contact, and the exit posture/screen position is the exact entry posture of the next interval. No standing-and-glowing interval: if the VFX is removed, the remaining action must still read as a fight. Write each effect as concept + rendering technique (material, streak/brush, core glow, edge attachment); keep impact color, enemy color, and scene base color distinguishable; no generic particles.';

export const COMBAT_VIDEO_RULE = 'Combat/VFX shot (hard): if this shot is a fight or supernatural clash, load the tier skill first (R1 sd-real-engine / R2 sd-combat-engine / R3 sd-xuanhuan-engine) and follow its force-chain and VFX-rendering rules; h3-prompt-writing only controls the final H3 format. Write each strike as anticipation → contact → result with an explicit body part and screen side; every effect concept carries a rendering technique; impact color, enemy color, and scene base color must differ; no generic particles, no standing-and-glowing, no subtitles/BGM/watermarks.';

// System-prompt block that makes the installed sd-* combat skills actually load at runtime.
// It is an explicit, conditional exception to the "Skill → task mapping is the only routing
// authority" rule in agent-loop.js — without this, combat nodes are never selected.
export const COMBAT_ROUTING_CONTRACT = [
  '[COMBAT / VFX SKILL ROUTING — conditional exception to the Skill → task mapping]',
  'If the chapter, script, or shot contains a fight, chase, duel, group battle, supernatural ability clash, transformation, spellcasting, or on-screen impact VFX, treat it as a combat segment and set a tier before writing storyboard or video prompts:',
  '- R1 realistic (fists, MMA, gunfire, car chase, stealth kill, no supernatural power) → load skill("sd-real-engine").',
  '- R2 physical / physical-supernatural hybrid (sword duel, swashbuckler, werewolf claw-and-bite, vampire super-strength, physical creature fight) → load skill("sd-combat-engine").',
  '- R3 magic / high-fantasy VFX (witch spell, hex, ritual, elemental blast, energy clash, large-scale magic, full transformation VFX) → load skill("sd-xuanhuan-engine").',
  'Western supernatural selection (the packs define tiers, not folklore creatures — apply this mapping on top of the tier skill):',
  '- Werewolf → R2 bestial physical (claw, bite, tackle) with the transformation written as a visible phase chain; magic-driven or stylized high-fantasy fights → R3.',
  '- Vampire → R2 superhuman close-quarters (speed, strength); blood or bat-swarm VFX only as a rendering layer; blood magic or ritual → R3.',
  '- Witch / coven → R3 spellcasting (hexes, potions, elemental magic) with Western-folklore props; never use high-fantasy sect or cultivator vocabulary for a Western witch.',
  '- Mixed creature fights → choose the tier by the dominant mode of that shot; never mix R1 physical rules with R3 magic language in one shot.',
  'If any shot is a hand close-up (spellcasting, gripping a weapon, a claw reach, or finger-tip energy), call skill_reference("sd-combat-engine", "hand-gesture-anatomy-lock.md") before writing that shot: spell out the geometry of all five fingers, mask the folded-knuckle overlap zone with a thin light filament, and use exactly one hand configuration per shot. Never write a bare gesture label such as "casts a spell with her hands".',
  'After skill(name), call skill_reference(name, ref) for the files that skill points to (for example sd-combat-engine: combat-iron-laws.md, combat-intensity-guardrails.md, vfx-rendering-mandate.md; sd-xuanhuan-engine: core-combat-laws.md, xuanhuan-elements-vfx.md, grand-scale-domains.md). The loaded tier skill is the authority for combat and VFX; h3-prompt-writing only controls the final H3 format.',
  'Combat hard rules: every 0.8–1.5s interval must include body displacement plus physical contact; cut on the impact frame and move immediately to the consequence — no 48/60/120fps slow-motion inserts, no lingering reaction shots, no floating hero orbit. 24fps throughout; one exchange gets 2–3 hard cuts, not one continuous slow take. No "standing still and glowing"; if VFX is removed the remaining action must still read as a fight; every effect concept must be paired with a rendering technique; impact color, enemy color, and scene base color must be distinguishable; no subtitles, BGM, or watermarks.',
].join('\n');

// Conditional reference routing for asset prompt writing. The asset nodes already must load
// image-prompt-writing; this block tells the Agent WHEN to pull a deeper reference file so the
// rules we imported actually fire instead of sitting unread in SKILL.md.
export const ASSET_REFERENCE_ROUTING_CONTRACT = [
  '[ASSET REFERENCE ROUTING — conditional, after loading image-prompt-writing]',
  'When writing a CHARACTER prompt, apply the face vocabulary, fabric vocabulary, design-intensity tier, 3–5 identity anchors, A-pose and enlarged three-quarter close-up rules from the image-prompt-writing skill body directly. Pick design intensity by role: restrained for everyday/uniform/ensemble, distinctive for leads and one or two memorable identifiers, high-concept only when the premise demands it; keep the vocabulary words identical across the close-up and all three turnaround views.',
  'When writing a SCENE prompt and the script/asset description does NOT already fix a specific location, call skill_reference("image-prompt-writing", "scene-anchor-library.md") before drafting: choose a Western-compatible location anchor with 3–6 key elements and the matching time/lighting/palette row. If the location is already fixed, do not call it — use the script words and keep the time/lighting/palette table consistent anyway.',
  'When writing a shot prompt with a hand close-up (spellcasting, weapon grip, claw reach, finger-tip energy), call skill_reference("sd-combat-engine", "hand-gesture-anatomy-lock.md") and spell out all five fingers; see the combat routing contract.',
  'Never claim a reference file was read unless the skill_reference tool call actually succeeded. If it fails, continue from the SKILL.md rules and record the miss in report.',
].join('\n');

// 技能混合路由契约：让 Agent 在阶段边界主动取回相关技能与 reference，而不是靠少量关键词猜测。
export const SKILL_ROUTING_CONTRACT = [
  'SKILL ROUTING (hard): the session already includes a routed package for pipeline/script/storyboard/video_prompt/music — do NOT call route_skills again for those same stages. When you need other stages, call route_skills once with `stages=[...]` and a short focus text; use `stage` only for a single stage. Chinese and English focus text are both supported.',
  'Any [STAGE SKILL PACKAGE] injected into the system prompt is authoritative for this session. Read the listed reference files with skill_reference() when their summary matches the shot, asset, or problem you are solving; do not rely on memory alone.',
  'Prefer specific high-signal references over generic role descriptions. A reference about hand anatomy, combat rhythm, scene anchoring, voice design, or music structure must be loaded before you write the corresponding prompt.',
  'If route_skills is unavailable, fall back to the COMBAT / ASSET contracts and the manually loaded skills in the system prompt. Never block production because routing failed.',
  'Domestic market: the routing package already carries the highest-priority Chinese narrative / East Asian visual override. Reference files that demand English story text or Western-only aesthetics are disabled.',
].join('\n');

// Market-aware variants: overseas keeps the exact original strings; domestic swaps only the
// folklore / location vocabulary. Tier routing and camera rules stay identical in both markets.
const WESTERN_SUPERNATURAL_SELECTION = [
  'Western supernatural selection (the packs define tiers, not folklore creatures — apply this mapping on top of the tier skill):',
  '- Werewolf → R2 bestial physical (claw, bite, tackle) with the transformation written as a visible phase chain; magic-driven or stylized high-fantasy fights → R3.',
  '- Vampire → R2 superhuman close-quarters (speed, strength); blood or bat-swarm VFX only as a rendering layer; blood magic or ritual → R3.',
  '- Witch / coven → R3 spellcasting (hexes, potions, elemental magic) with Western-folklore props; never use high-fantasy sect or cultivator vocabulary for a Western witch.',
  '- Mixed creature fights → choose the tier by the dominant mode of that shot; never mix R1 physical rules with R3 magic language in one shot.',
].join('\n');

const CHINESE_SUPERNATURAL_SELECTION = [
  'Chinese supernatural selection (the packs define tiers, not folklore creatures — apply this mapping on top of the tier skill):',
  '- 狼人 / shapeshifter → R2 bestial physical (claw, bite, tackle) with the transformation written as a visible phase chain; magic-driven or stylized high-fantasy fights → R3.',
  '- 僵尸 / vampire-like creature → R2 superhuman close-quarters (speed, strength); blood or bat-swarm VFX only as a rendering layer; blood magic or ritual → R3.',
  '- 妖术 / 道法 / 巫术 → R3 spellcasting with Chinese-folklore props (talisman paper, incense burner, jade seal, peach-wood blade); never force Western-folklore props onto a Chinese sorcerer.',
  '- Mixed creature fights → choose the tier by the dominant mode of that shot; never mix R1 physical rules with R3 magic language in one shot.',
].join('\n');

export const COMBAT_ROUTING_CONTRACT_DOMESTIC = COMBAT_ROUTING_CONTRACT.replace(WESTERN_SUPERNATURAL_SELECTION, CHINESE_SUPERNATURAL_SELECTION);
export const COMBAT_SCRIPT_RULE_DOMESTIC = COMBAT_SCRIPT_RULE.replace(
  'Witch: spellcasting with Western-folklore props and a visible cost.',
  'Witch / 方术: spellcasting with Chinese-folklore props (talisman paper, incense burner, jade seal) and a visible cost.'
);
export const ASSET_REFERENCE_ROUTING_CONTRACT_DOMESTIC = ASSET_REFERENCE_ROUTING_CONTRACT.replace(
  'choose a Western-compatible location anchor',
  'choose an East Asian / Chinese-compatible location anchor'
);

export function getCombatRoutingContract(market) {
  return isDomesticMarket(market) ? COMBAT_ROUTING_CONTRACT_DOMESTIC : COMBAT_ROUTING_CONTRACT;
}
export function getCombatStoryboardRule(market) {
  return isDomesticMarket(market)
    ? '打戏档位（硬性）：先定档再拆镜——R1 写实 → sd-real-engine，R2 肢体/生物混合 → sd-combat-engine，R3 法术/玄幻特效 → sd-xuanhuan-engine。每个2–3秒片段都要有身体位移与物理接触；上一片段的结束姿态就是下一片段的进入姿态。不要写“站着发光”；去掉特效后动作本身仍要像打戏。所有自然语言必须中文。'
    : COMBAT_STORYBOARD_RULE;
}
export function getCombatVideoRule(market) {
  return isDomesticMarket(market)
    ? '打戏/特效镜（硬性）：先加载对应档位技能（R1 sd-real-engine / R2 sd-combat-engine / R3 sd-xuanhuan-engine），再按力量链与特效规则写英文视频提示词（台词仍用中文原文放在 <d> 内）。每一击写蓄势 → 接触 → 结果，明确身体部位与画面左右；每个特效概念都要配渲染技法；打击色、敌人色、场景本色必须可区分；不要泛泛粒子、站着发光、字幕、配乐说明或水印。'
    : COMBAT_VIDEO_RULE;
}
export function getCombatScriptRule(market) {
  return isDomesticMarket(market) ? COMBAT_SCRIPT_RULE_DOMESTIC : COMBAT_SCRIPT_RULE;
}
export function getAssetReferenceRoutingContract(market) {
  return isDomesticMarket(market) ? ASSET_REFERENCE_ROUTING_CONTRACT_DOMESTIC : ASSET_REFERENCE_ROUTING_CONTRACT;
}

// —— Script generation ——
export function buildScriptMessages({ idea, novel, style, market }) {
  const { narrativeContract, visualAestheticContract, isDomestic } = getPromptContextContracts({ drama_market: market });
  const t = (en, cn) => (isDomestic ? cn : en);
  const source = novel?.trim()
    ? t('Novel text supplied by the user:\n', '用户提供的小说原文：\n') + novel.trim()
    : t('Story idea supplied by the user:\n', '用户提供的故事创意：\n') + (idea?.trim() || '(none)');
  const styleLine = style?.trim() ? `Visual style: ${style.trim()}. All visual elements (characters, scenes, props) must follow this style.` : '';
  const system = [
    t('You are a professional comic-drama (motion comic / voiced comic) screenwriter and storyboard artist.', '你是专业的中文漫剧（动态漫画/有声漫画）编剧与分镜设计师。'),
    t('Create a complete English script suitable for comic-drama production from the supplied novel text or story idea.', '根据提供的小说原文或故事创意，创作一份完整的中文漫剧剧本。人物名、地点名、作品名、场景头、动作与对白均为中文；视觉描述与镜头仍用英文书写。'),
    narrativeContract,
    visualAestheticContract,
    styleLine,
    t('Output only strictly valid JSON with exactly these keys (do not rename them):', '仅输出严格的合法 JSON，键名保持如下不变：'),
    JSON.stringify({
      title: t('Work Title', '作品名'),
      logline: t('One-sentence premise', '一句话梗概'),
      characters: [{ name: t('Character Name', '人物名'), appearance: t('English visual description of appearance, wardrobe, and temperament for text-to-image', '用于文生图的中文外貌、服饰与气质描述'), voice: t('English voice characteristic description for voice-reference', '用于音色参考的中文音色特征描述') }],
      scenes: [{ name: t('Scene Name', '场景名'), description: t('English environment, lighting, and style description for text-to-image', '用于文生图的中文环境、光线与风格描述') }],
      props: [{ name: t('Prop Name', '道具名'), description: t('English appearance description for text-to-image', '用于文生图的中文外观描述') }],
      storyboard: [{ shot: 1, scenes: [t('Scene Name', '场景名')], duration: 3, characters: [t('Character Name', '人物名')], props: [t('Prop Name', '道具名')], sub_shots: t('0-1.5s (close-up, short distance, frontal eye-level, static camera): English visual description; camera: static; background sound; dialogue: Character Name + English line. 1.5-3s (medium shot, frontal eye-level, tracking): English visual description; background sound; dialogue: Character Name + English line.', '0-1.5s（近景、短距离、正面平视、固定镜头）：中文视觉描述；镜头：固定；环境声；对白：人物名 + 中文台词。1.5-3s（中景、正面平视、跟拍）：中文视觉描述；环境声；对白：人物名 + 中文台词。') }],
    }, null, 2),
    t('Requirements:', '要求：'),
    '- characters: 1–5 entries, each with appearance and voice;',
    '- scenes: 1–5 entries;',
    '- Each storyboard entry is one scene-level long take: merge continuous action/dialogue/blocking in the same scene into one take; use the SHORTEST duration that honestly fits the content (typically 2–5s, max 10s), never pad a small action to fill 7–10s; any segment whose natural length exceeds 10s MUST be split into two consecutive shots; short cuts of 0.5–2s are allowed and preferred for simple actions;',
    '- A main take may include multiple characters, 1–2 scenes, and several props (name arrays);',
    '- Use sub_shots for a contiguous timeline (e.g. 0-1.5s, 1.5-3s). Intervals must meet end-to-end, start at 0, and sum to duration; allocate time by action density, never evenly stretch a small action across 3s slices. Each sub-shot states shot size/distance/angle/camera, visual, camera move, background sound, and dialogue (Character: line);',
    t('- Dialogue must be colloquial, voice-ready English with no action annotations. Use punctuation (! ? …) and short breaks for rhythm; never write "angrily" or "speaks quickly" into the dialogue text;', '- 对白必须是口语化、可直接朗读的中文，不写动作提示。用标点（！？……）与短句控制节奏；不要在对白里写"愤怒地"或"快速地说"；视觉描述、镜头与时间轴也全部用中文；'),
    t('- Output JSON only, with no extra text or explanation.', '- 只输出 JSON，不要附加任何解释。'),
  ].join('\n');
  return [
    { role: 'system', content: system },
    { role: 'user', content: source },
  ];
}

// —— Chapter script generation / rewriting ——
// Outputs a storyboard-ready English script: scene + action + dialogue + narration, not JSON.
const SCRIPT_SOURCE_LIMIT = 12000;
const SCRIPT_DEFAULT_INSTRUCTION = 'Polish the script without changing plot direction or ending; tighten pacing and make dialogue more colloquial so every scene can be split directly into shots.';

function clipScriptSource(text, limit = SCRIPT_SOURCE_LIMIT) {
  const s = String(text == null ? '' : text).trim();
  if (!s) return '';
  return s.length > limit ? s.slice(0, limit) + `\n… (truncated; only the first ${limit} characters were kept)` : s;
}

export function buildChapterScriptMessages({ chapterTitle, novel, idea, style, script, instruction, mode, market }) {
  const rewrite = mode === 'rewrite';
  const { narrativeContract, visualAestheticContract, isDomestic } = getPromptContextContracts({ drama_market: market });
  const t = (en, cn) => (isDomestic ? cn : en);
  const styleLine = style?.trim() ? `Visual style: ${style.trim()}.` : '';
  const combatProfile = detectCombatProfile([chapterTitle, novel, script].join(' '));
  const system = [
    t('You are a professional English comic-drama screenwriter. Write a chapter script that can be split directly into shots.', '你是专业的中文漫剧编剧。写出可直接拆分镜的中文章节剧本：场景头、动作、对白、旁白、人物名与地名均为中文；视觉描述与镜头仍用英文。'),
    narrativeContract,
    visualAestheticContract,
    styleLine,
    'Output format (strict):',
    '1. Organize by scenes; each scene starts with `[Scene N | Time | Location]`;',
    '2. In each scene write, in order: characters present, scene/action description, dialogue (`CHARACTER: line`), and necessary narration;',
    t('3. Dialogue must be colloquial English and directly voiceable. Use punctuation (! ? …) for emotion and pace; never write "angrily" or "speaks quickly" into dialogue text;', '3. 对白必须是口语化、可直接朗读的中文。用标点（！？……）表达情绪与节奏；不要在对白里写"愤怒地"或"快速地说"；'),
    '4. Cover the whole source scene by scene without dropping key events; keep character, location, and prop names stable;',
    '5. Output only the script body — no JSON, Markdown tables, title explanations, or extra notes.',
    '6. CAUSALITY AND CONTINUITY CONTRACT (hard, blocks delivery): the script must inherit the causal chain from the chapter novel text. Open the first scene on the bridge paragraph carried over from the previous chapter — the consequence of its ending event and the protagonist\'s immediate reaction; opening a brand-new scene out of nowhere is forbidden (Chapter One exception: open on a concrete event, never a settings/backstory list). Preserve the in-chapter trigger event for every major protagonist decision; a decision without its on-page trigger is forbidden. A worldbuilding rule may be explained in dialogue only after it has been demonstrated by the protagonist attempting or failing at least once in the script. Introduce at most one new rule or one new character in this chapter. Anchor backstory in a concrete scene or dialogue, never a one-sentence list. A script that breaks any of these must be repaired before delivery.',
    '7. STYLE HARD RULES (video adaptation): carry over scene labels and VO lines from the novel. Write only camera-visible content (action, expression, dialogue, visible picture); internal monologue, stacked emotion adjectives, abstract lyricism, reported thought ("he thought" / "she realized"), emotional summary paragraphs, and plot-irrelevant atmosphere are forbidden. Keep setting description to one sentence. Each sentence does exactly one job (information / action / hook); at most 3 sentences per paragraph and 20 words per sentence. Reveal backstory only through dialogue or action, never "as you know" narration. Preserve `[Scene N | Time | Location]` labels for new characters, location changes, and time jumps, with no transition paragraph. Keep each `VO:` line on its own line, at most 25 words.',
    '8. ACTION CONTINUITY CONTRACT (hard, blocks delivery): every physical action must be written as a visible three-phase chain — preparation/anticipation, contact or execution, and result/reaction — each phase in its own short sentence with an explicit subject and a concrete body part (e.g. "Poppy grips the banister with her right hand" / "Her fingers press into the dust" / "A smaller handprint appears beside hers" / "Poppy snatches her hand back"). Never compress an action into a single summary sentence ("She examines the room", "He thinks it over", "They argue"). Never describe an action only by its emotion or result; state the visible body movement that produces it. At a scene or shot boundary, carry the exact end posture and screen position into the next unit: the exit state of one action is the entry state of the next. Once an action is complete, never replay it — advance to its consequence. Forgetting a completed action or restarting it in a later shot is forbidden. Dialogue lines must be anchored to a visible body action or facial movement in the same scene; a bare dialogue exchange with no physical anchor is forbidden.',
    '9. ADAPTATION FIDELITY (hard, blocks delivery): convert the chapter into a script without slowing it down or inventing plot. Preserve the chapter\'s first-paragraph ignition, its irreversible change, and its ending hook as a visible or spoken beat — never soften the hook into an internal realization or an atmospheric pause. Chapter One opens on its concrete anomaly or conflict; later chapters open on the previous ending\'s consequence. No routine, travel, or setting-list opening. Keep dialogue and physical opposition camera-visible so every scene splits into shots directly.',
    combatProfile.combat
      ? `10. ${getCombatScriptRule(market)} Detected tier: ${combatProfile.tier}${combatProfile.creatures.length ? '; creatures: ' + combatProfile.creatures.join(', ') : ''}.`
      : '',
  ].filter(Boolean).join('\n');

  const parts = [`Chapter: ${chapterTitle || '(untitled)'}`];
  if (rewrite) {
    parts.push('Revision request: ' + (String(instruction || '').trim() || SCRIPT_DEFAULT_INSTRUCTION));
    parts.push('Existing script to rewrite:\n' + clipScriptSource(script));
    if (clipScriptSource(novel)) parts.push('Chapter novel text (plot/character reference only):\n' + clipScriptSource(novel));
    parts.push('Output the complete revised script body, not a change log.');
  } else if (clipScriptSource(novel)) {
    parts.push(t('Chapter novel text. Write a complete English script from it:\n', '章节小说原文。请根据它写出完整的中文剧本：\n') + clipScriptSource(novel));
    parts.push(t('Output the complete script body.', '只输出完整剧本正文。'));
  } else {
    parts.push(t('Story idea. Expand it into a complete English script:\n', '故事创意。请扩写为完整的中文剧本：\n') + (String(idea || '').trim() || '(none)'));
    parts.push(t('Output the complete script body.', '只输出完整剧本正文。'));
  }

  return [
    { role: 'system', content: system },
    { role: 'user', content: parts.join('\n\n') },
  ];
}

const QWEN_IMAGE_GUIDE = [
  '1. Prefer structured description over narrative prose: subject → environment/background → lighting/material/palette/camera angle; avoid long run-on sentences.',
  '2. Priority: core subject features first, then environment, then details (material, light, palette, viewpoint).',
  '3. Concise over verbose: 1–3 English sentences, about 80–150 words.',
  '4. State camera view explicitly: close-up / medium / wide, front / side / back, eye-level / high / low.',
  '5. Real text belonging to the subject (signage, book title, packaging label, screen copy, brand/logo) may appear and must be written in English with its content and placement. No unrelated subtitle bars, watermarks, signatures, or gibberish.',
  '6. Always provide negative_prompt: general exclusions `blurry, low quality, pixelated, distorted, watermark, oversaturated, artificial, plastic-looking`; characters additionally `extra fingers, deformed hands, mutated hands, fused fingers, plastic skin, over-smoothed`.',
].join('\n');

// 朝代锚：从项目 context.era 读取（如「宋朝」），注入素材扩写，保证服装/建筑/道具/礼仪符合该朝代。
export function getEraDirective(project) {
  const era = String(project?.context?.era || '').trim();
  if (!era) return '';
  return 'HISTORICAL ERA (hard): ' + era + '. Every wardrobe, hairstyle, architecture, prop, and social detail must be historically consistent with this era; no anachronistic elements.';
}

export function buildAssetPromptMessages({ type, name, description, scriptSummary, style, market, era, project }) {
  const domestic = isDomesticMarket(market);
  const t = (en, cn) => (domestic ? cn : en);
  const typeLabel = t({ character: 'character', scene: 'scene', prop: 'prop' }[type] || 'asset', { character: '人物', scene: '场景', prop: '道具' }[type] || '素材');
  const typeRule = t(
    type === 'character'
      ? '- This is a character turnaround sheet: include (1) the left third as a three-quarter chest-up face close-up (features, hairstyle, expression, temperament) whose rendered face is visibly larger than the face in any full-body view, hair and chin fully in frame, and (2) the right two thirds as full-body front/side/back views from head to toe, fully in frame and uncropped, all in a relaxed A-pose with arms slightly away from the torso, hands natural, legs uncrossed, no action pose and no garment hiding the silhouette. Appearance, wardrobe, and palette must be identical across views. Simple light background, horizontal layout. Turnaround geometry: the side view is a true 90-degree profile, the back view never turns its head, all three full-body views share one foot baseline and the same scale, orthographic or weak perspective, and every left/right detail stays on the character\'s own body side across views;'
      : type === 'scene'
        ? '- This is a scene environment plate: emphasize atmosphere, spatial perspective, lighting, and style; the whole frame must work as a background. Keep it completely free of characters — no people, no figures, no silhouettes, no human shadows. Give the scene one landmark and one leading line (road, lamp row, light shaft) that aims the eye at it;'
        : '- This is a prop image: pure white background, only the prop itself, no people, no scene, no unrelated elements. Real text/labels/packaging/brand logos belonging to the prop must be kept and written in English with placement; describe only the prop\'s shape, material, and details;',
    type === 'character'
      ? '- 这是人物转面设定图：左侧三分之一为三分之四侧面胸像特写（五官、发型、表情、气质），脸部明显大于任何全身视图中的脸，头发与下巴完整入画；右侧三分之二为头到脚的正面/侧面/背面全身视图，完整不裁切，统一放松的 A 字站姿，手臂略离开躯干，双手自然，双腿不交叉，不要动作姿势，服装不能遮住身体轮廓。各视图的容貌、服装与配色必须完全一致。浅色简洁背景，横版构图。转面几何：侧面必须是真正的90度侧脸，背面不可回头，三个全身视图共用同一脚底基线与相同比例，使用正交或弱透视，所有左右细节都保持在角色自身同一侧；'
      : type === 'scene'
        ? '- 这是场景环境底图：强调氛围、空间透视、光线与风格，整幅画面都要能作为背景使用。画面内不得出现任何人物——不要人物、身影、剪影或人影。给场景设置一个主地标和一条引导线（道路、灯列、光束）把视线引向它；'
        : '- 这是道具图：纯白背景，只画道具本身，不要人物、场景或无关元素。道具自带的真实文字/标签/包装/品牌标识应保留并写明位置；只描述道具的形状、材质与细节；',
  );
  const user = [
    t(`Write English text-to-image prompts for a ${typeLabel} in a comic-drama project.`, `请为中文漫剧项目撰写${typeLabel}的英文文生图提示词（设定描述用中文，输出的提示词用英文）。`),
    t('Type: ', '类型：') + typeLabel,
    t('Name: ', '名称：') + name,
    t('Setting description: ', '设定描述：') + (description || t('(none; infer reasonably from the name and script)', '（无；根据名称和剧本合理补充）')),
    t('Script summary: ', '剧本摘要：') + (scriptSummary || t('(none)', '（无）')),
    ...(era && era.trim() ? [t('Historical era: ', '历史年代：') + era.trim()] : []),
    t('Requirements:', '要求：'),
    typeRule,
    t('- Visual style: ', '- 视觉风格：') + (style?.trim() || t('polished comic-drama illustration style', '精致的中文漫剧插画风格')) + t(' (keep consistent with the whole project);', '（与整部项目保持一致）；'),
    t('- Follow the image-guide principles in the system prompt: structured categories (subject → environment → details), concise (80–150 words), explicit camera view;', '- 遵循系统提示中的图像指南原则：结构化类别（主体 → 环境 → 细节），简洁（80–150字），明确镜头视角；'),
    t('- Provide negative_prompt as well;', '- 同时提供 negative_prompt；'),
    t('- Write prompt and negative_prompt entirely in English, ready to feed directly to the text-to-image model;', '- prompt 与 negative_prompt 必须全部用英文书写，可直接送入文生图模型；'),
    '- Output only JSON: {"prompt":"...","negative_prompt":"..."}.',
  ].join('\n');
  const roleText = t('You are a professional AI image-prompt expert specializing in English prompts for Qwen-Image-2512 / Krea2. Follow these image-guide principles strictly:', '你是专业的图像提示词专家，擅长为中文漫剧项目撰写 Qwen-Image-2512 / Krea2 的英文提示词。请严格遵循以下图像指南原则：');
  return [
    { role: 'system', content: roleText + '\n\n<Image Guide>\n' + QWEN_IMAGE_GUIDE + '\n</Image Guide>\n\n' + getImagePromptLanguageContract(market) + '\n\n' + getVisualAestheticContract(market, project || (style || era ? { style, context: { era } } : undefined)) + '\n\n' + EMPTY_PLATE_RULES + '\n\nOutput only JSON: {"prompt":"...","negative_prompt":"..."}.' },
    { role: 'user', content: user },
  ];
}

export function fallbackAssetPrompt({ type, name, description, style, market }) {
  const isDomestic = isDomesticMarket(market);
  const t = (en, cn) => (isDomestic ? cn : en);
  if (isDomestic) {
    const d = description?.trim() || '';
    const s = style?.trim() || '精致的东亚中文漫剧插画风格';
    const tail = '东亚/中式审美，符合故事时代；画面中不要出现文字、字幕、水印或标志；视觉风格：' + s;
    const commonNeg = '模糊，低质量，像素化，水印，过度饱和，塑料感';
    if (type === 'character') {
      return {
        prompt: `人物转面设定图：${name}${d ? '，' + d : ''}；左侧三分之一为三分之四侧面胸像特写（东亚五官、发型、表情、气质），脸部明显大于全身视图中的脸；右侧三分之二为放松 A 字站姿的正面、侧面、背面全身视图，头到脚完整入画；各视图容貌与服饰完全一致，侧面为真正90度侧脸，背面不回头；浅色简洁背景，横版。${tail}`,
        negative_prompt: commonNeg + '，多余手指，畸形手部，融合手指，网红脸，欧美五官',
      };
    }
    if (type === 'scene') {
      return {
        prompt: `场景：${name}${d ? '，' + d : ''}；东亚/中式环境，符合故事时代；强调氛围、空间透视、光线与风格，一个主地标与引导线；画面内不得出现任何人物，整幅可作为背景。${tail}`,
        negative_prompt: commonNeg + '，人物，身影，人脸，西式建筑，现代元素',
      };
    }
    return {
      prompt: `道具：${name}${d ? '，' + d : ''}；纯白背景，只画道具本身，不要人物或无关元素；东亚/中式道具设计；强调形状、材质与细节。${tail}`,
      negative_prompt: commonNeg + '，人物，多余元素，西式道具',
    };
  }
  const s = style?.trim() || t('polished Western comic-drama illustration style', 'polished East Asian comic-drama illustration style');
  const d = description?.trim() || '';
  const textRule = '; allow real text belonging to the subject (signage, book title, packaging label, brand name/logo), written in English with placement; no unrelated subtitle bars, watermarks, signatures, or gibberish';
  const aestheticPrompt = t('; STRICTLY Western/European-American aesthetic: Western facial structure, hair, wardrobe, and styling only', '; East Asian / Chinese aesthetic: East Asian facial structure, hair, wardrobe, and styling appropriate to the setting; no visible Chinese text');
  const aestheticNeg = t('East Asian face, Chinese facial structure, single eyelid, hanfu, qipao, cheongsam, tangzhuang, mamianqun, kimono, hanbok, Chinese characters, East Asian palace architecture', 'Western-only facial structure, European-American period costume, Western architecture as default');
  const commonNeg = 'blurry, low quality, pixelated, watermark';
  const face = t('Western features', 'East Asian features');
  const wardrobe = t('Western wardrobe palette', 'East Asian wardrobe palette');
  const sceneAnchor = t('Western/European-American environment with Western architecture and English signage', 'East Asian / Chinese environment with East Asian architecture; no visible Chinese signage');
  const propAnchor = t('Western/European-American prop design', 'East Asian / Chinese prop design');
  if (type === 'character') {
    return {
      prompt: `Character turnaround sheet: ${name}${d ? ', ' + d : ''}; left 1/3 is a three-quarter chest-up face close-up (${face}, hairstyle, expression, temperament) with the rendered face visibly larger than in any full-body view; right 2/3 shows full-body front, side, and back views in a relaxed A-pose with arms slightly away from the torso, legs uncrossed, head to toe fully in frame and uncropped; identical appearance and ${wardrobe} across views; the side view is a true 90-degree profile, the back view never turns its head, all three full-body views share one foot baseline and the same scale, orthographic or weak perspective, and every left/right detail stays on the character's own body side across views; simple light background, horizontal layout${aestheticPrompt}${textRule}; visual style: ${s}`,
      negative_prompt: commonNeg + ', extra fingers, deformed hands, mutated hands, fused fingers, plastic skin, over-smoothed, ' + aestheticNeg,
    };
  }
  if (type === 'scene') {
    return {
      prompt: `Scene: ${name}${d ? ', ' + d : ''}; ${sceneAnchor}; emphasize environment mood, spatial perspective, lighting, and style; one dominant landmark with a leading line aiming the eye at it; no characters in the plate; complete frame usable as a background${aestheticPrompt}${textRule}; visual style: ${s}`,
      negative_prompt: commonNeg + ', oversaturated, artificial, plastic-looking, people, characters, figures, identifiable face, ' + aestheticNeg,
    };
  }
  return {
    prompt: `Prop: ${name}${d ? ', ' + d : ''}; pure white background, only the prop itself, no people or unrelated elements; ${propAnchor}; real text/labels/packaging/brand logos belonging to the prop must be kept and written in English${aestheticPrompt}${textRule}; emphasize shape, material, and details; visual style: ${s}`,
    negative_prompt: commonNeg + ', person, extra elements, ' + aestheticNeg,
  };
}

// Fixed composition constraint for Qwen-Image 2.1 / Krea2 character assets.
export const CHARACTER_T2I_LAYOUT_CONSTRAINT = 'The left 1/3 of the frame is a three-quarter chest-up face close-up (features, hairstyle, expression, and temperament clearly visible), with the rendered face visibly larger than the face in any full-body view and hair and chin fully in frame. The right 2/3 contains three neat full-body turnaround views — front, side, and back — from head to toe, fully in frame and uncropped, all in a relaxed A-pose with arms slightly away from the torso, hands natural, legs uncrossed. Pure white background. Good body proportions.\nVisual alignment: all three views must match exactly in height, facial-feature placement, wardrobe folds, and overall form.\nTurnaround geometry (hard): the middle full-body view is a true 90-degree side profile, never a three-quarter view; the back view never turns its head toward the camera. All three full-body figures share the same foot baseline and the same scale, with head top and shoe soles fully inside the frame. Use an orthographic or weak-perspective camera — no wide-angle distortion, no action pose, no clothing obscuring the body silhouette. Left/right details belong to the character, not to the screen: a scar on the character\'s own left eyebrow appears on screen-right in the front view and must NOT be mirrored in the side or back view; keep every asymmetric detail on the same body side across all views.';

export function buildStoryboardMessages(script, style, market) {
  const { narrativeContract, visualAestheticContract, isDomestic } = getPromptContextContracts({ drama_market: market });
  const t = (en, cn) => (isDomestic ? cn : en);
  const styleLine = style?.trim() ? t(`Visual style: ${style.trim()}.`, `视觉风格：${style.trim()}。`) : '';
  const combatProfile = detectCombatProfile(JSON.stringify(script || ''));
  const combatLine = combatProfile.combat
    ? `\n${getCombatStoryboardRule(market)} ${t('Detected tier: ', '识别档位：')}${combatProfile.tier}${combatProfile.creatures.length ? t('; creatures: ', '；生物：') + combatProfile.creatures.join(', ') : ''}.`
    : '';
  const sceneName = t('Scene Name', '场景名');
  const characterName = t('Character Name', '人物名');
  const propName = t('Prop Name', '道具名');
  const dialogueExample = t('dialogue: Character Name + English line', 'dialogue: 人物名 + 中文台词');
  const dialogueRule = t('Dialogue must be colloquial English with punctuation (! ? …) carrying emotion and pace; never write emotion labels into the dialogue text.', '角色名、对白、视觉描述、镜头与时间轴全部必须用中文；对白用中文标点（！？……）承载情绪与节奏，不要在对白里写情绪标签。');
  const videoPromptRule = isDomestic
    ? 'VIDEO PROMPT (exception, highest priority): the separate video_prompt field is written in English for MiniMax H3; spoken lines inside it stay as Chinese originals wrapped in <d>...</d>, never translated into English.'
    : '';
  return [
    { role: 'system', content: `You are a comic-drama storyboard artist. From the script, output a storyboard list as JSON: {"storyboard":[{"shot":1,"scenes":["${sceneName}"],"duration":3,"characters":["${characterName}"],"props":["${propName}"],"sub_shots":"0-1.5s (close-up, short distance, frontal eye-level, static camera): ${t('English visual', '中文视觉描述')}; camera: ${t('static', '固定')}; background sound; ${dialogueExample}. 1.5-3s (...): ..."}]}. Each shot is one scene-level long take; merge continuous action into one take, but use the SHORTEST duration that honestly fits the visible content (typically 2–5s, max 10s) — never pad a small action to 7–10s with breath/gaze/reaction filler, that causes 0.5x-speed slow motion; any natural segment longer than 10s must be split into two consecutive shots. Use name arrays for characters/scenes/props. sub_shots is a contiguous timeline of ${t('English visual prompts', '中文视觉描述与镜头时间轴')} whose intervals meet end-to-end, start at 0, and sum to duration; allocate time by action density (simple action 0.5–2s), never evenly stretch a small action across 3s slices. ${dialogueRule} ${videoPromptRule}
ENTITY REF BINDING (hard): when a video_prompt declares "__MINIMAX_H3_REF_N__ is <name>", bind that reference at the entity's first appearance in the body — "<Character> (matching __MINIMAX_H3_REF_N__)" for a person, "<scene/prop> from __MINIMAX_H3_REF_N__" for a scene or prop. Never leave a named declared character or scene unbound; the model only sees flat media slots and will pick the wrong image. OFFSCREEN SPEAKER MEDIA (hard): characters/scenes/props arrays must contain only entities visible in the shot. A speaker heard from offscreen or through a wall goes in the audios array by voice-asset name, never in characters — their face image would become a reference and H3 may render it as the on-screen subject. In the video_prompt header, number visible image references first (characters → scenes → props), then offscreen voice references. REF SLOT ORDER (hard): character_ids → scene_ids → prop_ids order must exactly match that header numbering; the main visible subject must be the first character image (REF_1), never a secondary character. DIALOGUE VOICE LOCK (hard): whenever a spoken line appears in sub_shots, state whose voice carries it immediately before the line (for example "in Lin Shiyin's voice from __MINIMAX_H3_REF_N__", or "Narration carried by __MINIMAX_H3_REF_N__" for narration). Never write a bare dialogue line that leaves the speaker's voice unidentified; repeat the voice lock on every line including consecutive lines by the same speaker. ACTION CONTINUITY (hard): split every action into visible phases (anticipation → contact/execution → result/reaction) and assign each phase its own time interval. The exit posture and screen position at the end of one interval must be the exact entry posture of the next — never jump, reset, or replay a completed action. State body parts and screen-left/screen-right positions explicitly; zero pronouns (no "he continues", "she does the same", "same as above", "previous shot"). A dialogue line must sit inside the same interval as a visible body movement or facial expression.${combatLine} ${styleLine}${narrativeContract}${visualAestheticContract}Output JSON only.` },
    { role: 'user', content: 'Script:\n' + JSON.stringify(script, null, 2) },
  ];
}

// —— MiniMax H3 video prompt fallback ——
// Used only when the LLM has not written shot.video_prompt via h3-prompt-writing.
// References are injected with __MINIMAX_H3_REF_N__ and style/character/scene consistency.
export function fallbackVideoPrompt({ references, style, characterDesc, sceneDesc, subShots, camera, visual, dialogue, characterName, market, project }) {
  const domestic = isDomesticMarket(market);
  const parts = [];
  if (style) parts.push('Visual style: ' + style);
  if (project) parts.push(getProjectVisualRules({ project }));
  parts.push(domestic
    ? EAST_ASIAN_VISUAL_LINE
    : 'Western-only aesthetic: European-American face, hair, wardrobe, architecture, and props; no East Asian or Chinese facial features, clothing, signage, or period elements');
  (references || []).forEach((ref, i) => {
    parts.push('__MINIMAX_H3_REF_' + (i + 1) + '__' + (ref.label || 'reference'));
  });
  parts.push('ENTITY REF BINDING: at the first body mention of each declared image reference, bind it — a person as "(matching __MINIMAX_H3_REF_N__)", a scene or prop as "from __MINIMAX_H3_REF_N__". Never leave a declared character or scene unbound; the model only sees flat media slots and will otherwise pick the wrong image.');
  parts.push('OFFSCREEN SPEAKER MEDIA: only characters visible in the frame may contribute face images. Bind offscreen or through-wall speakers through their voice references, not character images; number visible image refs first (characters → scenes → props), then voice refs.');
  if (characterDesc) parts.push('Keep the character consistent: ' + characterDesc);
  if (sceneDesc) parts.push('Keep the scene consistent: ' + sceneDesc);
  const combatProfile = detectCombatProfile([subShots, visual, characterDesc, sceneDesc].join(' '));
  if (combatProfile.combat) parts.push(`${domestic ? getCombatVideoRule(market) : COMBAT_VIDEO_RULE} Detected tier: ${combatProfile.tier}${combatProfile.creatures.length ? '; creatures: ' + combatProfile.creatures.join(', ') : ''}`);
  if (subShots) {
    parts.push((domestic ? 'Shot timeline (Chinese source text): ' : 'Shot timeline: ') + subShots);
    parts.push('Action continuity: each visible action must read as anticipation, contact/execution, then result/reaction; the end posture of one moment is the start posture of the next; never replay a completed action and never use "same as above" or "continues"');
  }
  else {
    if (camera) parts.push('Camera: ' + camera);
    if (visual) parts.push(visual);
    if (dialogue) parts.push(domestic
      ? `The character says in their own voice: <d>${dialogue}</d>`
      : `${characterName || 'The character'} says in ${characterName || 'The character'}'s voice "${dialogue}" with emotion and pace following the punctuation`);
  }
  parts.push('Reference images are for appearance/style/scene only (never treat them as first/last frames or keyframes). Reference sheets (character turnarounds, scene grids, prop boards) must never appear in the final frame. No text, subtitles, watermarks, logos, slogans, or signatures in the frame.');
  return parts.join(', ');
}

// —— Style anchor helpers ————————————————————————————————————————————————
// 画面风格锚的提取 / 判定 / 注入。两个写入口（update_shot / update_asset）与存量修复脚本共用，
// 保证「缺锚自动补」只有一份实现，避免在线写入与离线修复逻辑漂移。
// project.style 常带中文括注（如 "(体积光)"、"(丰富材质纹理: ...)"），而视觉提示词必须是纯英文；
// 这里去掉含中文的括注，保留其中的英文部分，再压缩多余空格。
export function extractAnchorFromStyle(style) {
  if (!style || typeof style !== 'string') return '';
  return String(style)
    .replace(/\(([^)]*)\)/g, (m, inner) => {
      if (!/[\u4e00-\u9fff]/.test(inner)) return m;
      const en = inner
        .replace(/[\u4e00-\u9fff]+/g, '')
        .replace(/^[：:\s]+/, '')
        .replace(/\s+/g, ' ')
        .trim();
      return en ? '(' + en + ')' : '';
    })
    .replace(/\s+/g, ' ')
    .replace(/\s+,/g, ',')
    .trim();
}

const STYLE_PHRASE_STOP = new Set(['and', 'the', 'with', 'of', 'in', 'a']);
function anchorPhrases(anchor) {
  if (!anchor) return [];
  const segments = anchor
    .split(/[,，]/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter((s) => s.length >= 8);
  const phrases = [];
  for (const seg of segments.slice(0, 8)) {
    phrases.push(seg);
    // 同时收录每段的核心短标记：实测 LLM 会写出 "Studio Ghibli-inspired rendering" /
    // "semi-realistic anime with Chinese ink wash texture" 等等价措辞，完整切片匹配不到，
    // 若只按整段判定就会把已带风格的提示词误判为缺锚、重复追加整段。
    const words = seg.toLowerCase().replace(/[^\w\s-]/g, ' ').split(/\s+/).filter(Boolean);
    if (words.length >= 2 && !STYLE_PHRASE_STOP.has(words[0]) && !STYLE_PHRASE_STOP.has(words[1])) {
      phrases.push(words[0] + ' ' + words[1]);
    }
  }
  return [...new Set(phrases)];
}

// 核心锚点词组：命中任一即认为提示词已带画面风格，不重复追加整段锚。
export function styleAnchorPhrases(style) {
  return anchorPhrases(extractAnchorFromStyle(style));
}

// 缺锚则在末尾追加 "Visual style: <纯英文锚>"；空文本或空 style 原样返回，
// 保留「清空提示词即解锁、让 LLM 重写」的既有语义。
export function ensureStyleAnchor(text, style) {
  const original = text == null ? '' : String(text);
  if (!original.trim()) return original;
  const anchor = extractAnchorFromStyle(style);
  if (!anchor) return original;
  const lower = original.toLowerCase();
  if (anchorPhrases(anchor).some((p) => lower.includes(p.toLowerCase()))) return original;
  return original.replace(/\s+$/, '') + ' Visual style: ' + anchor;
}

// —— 变体（服装/年龄）市场规则强制 ————————————————————————————————————
// change_age 曾写死 Western 规则；change_outfit 又让显式 prompt 绕过市场规则，
// 导致国内古装项目生成出牛仔夹克/皮夹克等西式变体。在线写入与存量修复共用此函数。
const VARIANT_WESTERN_TERMS = [
  [/\bwestern\/european-american\b/gi, 'East Asian'],
  [/\beuropean-american\b/gi, 'East Asian'],
  [/\bwestern face\b/gi, 'East Asian face'],
  [/\bwestern outfit\b/gi, 'Chinese outfit'],
  [/\bwestern wardrobe\b/gi, 'Chinese wardrobe'],
  [/\bwestern hairstyle\b/gi, 'East Asian hairstyle'],
  [/\bdenim jacket\b/gi, 'Chinese indigo cotton jacket'],
  [/\bleather jacket\b/gi, 'Chinese-style padded jacket'],
  [/\bjeans\b/gi, 'cotton trousers'],
  [/\bblazer\b/gi, 'Chinese long gown'],
  [/\bbusiness suit\b/gi, 'Chinese formal robe'],
  [/\btrench coat\b/gi, 'Chinese padded coat'],
  [/\bhoodie\b/gi, 'Chinese cotton jacket'],
  [/\bsneakers\b/gi, 'cloth shoes'],
];
const VARIANT_LOCK_DOMESTIC = '[MARKET LOCK: East Asian / Chinese] ' + EAST_ASIAN_FACE_WARDROBE_RULE
  + ' Any Western garment or face terminology remaining above must be overridden with period-appropriate East Asian / Chinese equivalents.';

// 国内：替换西式服饰/面孔词汇并追加东亚规则锁（幂等）；海外：原样返回。
export function enforceVariantMarketRule(prompt, market) {
  const text = String(prompt || '').trim();
  if (!text) return text;
  if (getDramaMarket({ drama_market: market }) !== DRAMA_MARKET_DOMESTIC) return text;
  // 已加锁直接返回：否则词表替换会二次改写规则锁自身文本，破坏幂等。
  if (/\[MARKET LOCK: East Asian/i.test(text)) return text;
  let out = text;
  for (const [re, to] of VARIANT_WESTERN_TERMS) out = out.replace(re, to);
  return out.replace(/\s+$/, '') + ' ' + VARIANT_LOCK_DOMESTIC;
}

// —— Dialogue speaker parsing and reference-audio constraints ——
// A shot allows at most this many speakers (≥3 speakers must be split into multiple shots).
export const MAX_SPEAKERS_PER_SHOT = 2;
// Maximum audio segments in a single shot's reference list (MiniMax H3 maxAudioVideo limit).
export const MAX_AUDIO_REFS = 3;

// Extract speaker names from a dialogue string. Each line is `Character: line`.
// Strips parenthetical stage cues (English or Chinese) and trailing punctuation; skips lines without a colon.
export function dialogueSpeakerNames(dialogue) {
  if (!dialogue) return [];
  const names = new Set();
  for (const line of String(dialogue).split(/\r?\n/)) {
    const t = line.trim();
    if (!t) continue;
    const m = t.match(/^(.+?)[：:]/);
    if (!m) continue;
    const name = m[1]
      .replace(/[(（][^()（）]*[)）]/g, '')
      .replace(/[，。、,;；!！?？.·]+$/g, '')
      .trim();
    if (name) names.add(name);
  }
  return [...names];
}

// Parse the largest end time from a sub-shot timeline. Supports seconds, s, sec, secs, and 秒.
export function parseSubShotEndSeconds(text) {
  if (!text) return null;
  let max = null;
  const re = /(\d+(?:\.\d+)?)\s*[-~—–至到]\s*(\d+(?:\.\d+)?)\s*(?:秒|seconds?|secs?|s)/gi;
  let m;
  while ((m = re.exec(text)) !== null) {
    const end = parseFloat(m[2]);
    if (max === null || end > max) max = end;
  }
  return max;
}

export function validateSubShots(duration, subShots) {
  const maxEnd = parseSubShotEndSeconds(subShots);
  if (maxEnd !== null && maxEnd > (parseFloat(duration) || 0)) {
    return `Sub-shot timeline ends at ${maxEnd}s, which exceeds the shot duration of ${parseFloat(duration) || 0}s`;
  }
  return null;
}
